import { NextResponse } from "next/server"
import { advisoryDescription, lookupMotHistory, motHistoryConfigured } from "@/lib/mot-history"
import { dvlaConfigured, lookupDvla } from "@/lib/dvla-ves"
import { isPlausibleVrm } from "@/lib/portal/vrm"
import { limitByIp } from "@/lib/rate-limit"

// Public (the guest "post a job" form uses it), so it is rate limited per IP: every call is a metered DVSA request.
export async function GET(req: Request) {
  const [motOn, dvlaOn] = await Promise.all([motHistoryConfigured(), dvlaConfigured()])
  if (!motOn && !dvlaOn) return NextResponse.json({ available: false })

  const reg = new URL(req.url).searchParams.get("reg") ?? ""
  if (!reg) return NextResponse.json({ available: true }) // lets the form check whether to show a lookup button at all
  if (!isPlausibleVrm(reg)) return NextResponse.json({ error: "Enter a valid registration" }, { status: 400 })

  const limited = await limitByIp(req.headers, "vehicle-lookup", 20, 10 * 60_000)
  if (limited) return limited

  // DVSA first (it has the model); DVLA covers vehicles with no MOT history yet, or DVSA being down. Both run together:
  // DVLA also adds tax, engine size and CO2, which DVSA doesn't have.
  const [mot, dvla] = await Promise.all([lookupMotHistory(reg), dvlaOn ? lookupDvla(reg) : null])
  let result = mot
  if (!result.ok && dvla) {
    if (dvla.ok || result.reason === "UNAVAILABLE" || dvla.reason === "NOT_FOUND") result = dvla
  }
  const extra = dvla?.ok ? dvla.vehicle : null
  if (!result.ok) {
    if (result.reason === "UNAVAILABLE") return NextResponse.json({ available: false })
    if (result.reason === "NOT_FOUND") return NextResponse.json({ available: true, found: false })
    return NextResponse.json({ error: "Vehicle lookup is unavailable right now — you can fill the details in yourself." }, { status: 502 })
  }
  const v = result.vehicle
  return NextResponse.json({
    available: true,
    found: true,
    vehicle: {
      registration: v.registration,
      make: v.make,
      model: v.model,
      year: v.year,
      fuel: v.fuel,
      colour: v.colour ?? extra?.colour ?? null,
      motExpiry: v.motExpiry,
      mileage: v.latestMileage,
      engineCc: extra?.engineCc ?? null,
      co2: extra?.co2 ?? null,
      firstRegistered: extra?.firstRegistered ?? null,
      taxStatus: extra?.taxStatus ?? null,
      taxDue: extra?.taxDue ?? null,
      motStatus: extra?.motStatus ?? null,
      bodyType: extra?.bodyType ?? null,
    },
    recentTests: v.tests.slice(0, 3),
    adviceDescription: advisoryDescription(v),
  }, { headers: { "Cache-Control": "private, max-age=3600" } })
}
