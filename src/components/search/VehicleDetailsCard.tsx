"use client"

import { useEffect, useState } from "react"
import { CalendarDays, CheckCircle2, Fuel, Gauge, Leaf, Palette, Car, ShieldCheck, Receipt, Milestone } from "lucide-react"
import type { LookedUpVehicle } from "@/components/shared/VehicleLookup"
import { isPlausibleVrm, normaliseVrm } from "@/lib/portal/vrm"
import { lookupVehicleCached } from "@/lib/vehicle-lookup-client"

interface Fallback {
  make: string | null
  model: string | null
  year: string | null
  fuel: string | null
}

const ukDate = (iso: string | null | undefined) => {
  if (!iso) return null
  const [y, m, d] = iso.split("-")
  return d ? `${d}/${m}/${y}` : m ? `${m}/${y}` : y
}

/**
 * Details of the vehicle being searched for, shown at the top of the search results. Looks the registration up itself
 * (so a shared link still shows it); falls back to the make/model the hero search put in the URL.
 */
export function VehicleDetailsCard({ registration, fallback }: { registration: string; fallback: Fallback }) {
  const reg = normaliseVrm(registration)
  const [vehicle, setVehicle] = useState<LookedUpVehicle | null>(null)

  useEffect(() => {
    if (!reg || !isPlausibleVrm(reg)) return
    let cancelled = false
    // Cached per tab, so the lookup the home search already made isn't repeated here.
    lookupVehicleCached(reg).then((v) => {
      if (!cancelled) setVehicle(v)
    })
    return () => {
      cancelled = true
    }
  }, [reg])

  const make = vehicle?.make ?? fallback.make
  const model = vehicle?.model ?? fallback.model
  const title = [make, model].filter(Boolean).join(" ")
  if (!reg || (!vehicle && !title)) return null

  const fields: { icon: typeof Car; label: string; value: string | null }[] = [
    { icon: CalendarDays, label: "Year", value: vehicle?.year ? String(vehicle.year) : fallback.year },
    { icon: Palette, label: "Colour", value: vehicle?.colour ?? null },
    { icon: Fuel, label: "Fuel", value: vehicle?.fuel ?? fallback.fuel },
    { icon: Gauge, label: "Engine", value: vehicle?.engineCc ? `${vehicle.engineCc.toLocaleString("en-GB")} cc` : null },
    { icon: Leaf, label: "CO₂", value: vehicle?.co2 != null ? `${vehicle.co2} g/km` : null },
    { icon: Car, label: "Body", value: vehicle?.bodyType ?? null },
    { icon: CalendarDays, label: "First registered", value: ukDate(vehicle?.firstRegistered) },
    { icon: Milestone, label: "Mileage", value: vehicle?.mileage ? `${vehicle.mileage.toLocaleString("en-GB")} mi` : null },
  ].filter((f) => f.value)

  const motDue = vehicle?.motExpiry ? `due ${ukDate(vehicle.motExpiry)}` : null
  const motText = vehicle?.motStatus
    ? `MOT: ${vehicle.motStatus}${motDue ? ` · ${motDue}` : ""}`
    : motDue
      ? `MOT ${motDue}`
      : null
  const motBad = !!vehicle?.motStatus && !/^valid$/i.test(vehicle.motStatus)
  const taxText = vehicle?.taxStatus ? `Tax: ${vehicle.taxStatus}${vehicle.taxDue ? ` · due ${ukDate(vehicle.taxDue)}` : ""}` : null
  const taxBad = !!vehicle?.taxStatus && !/^taxed|sorn$/i.test(vehicle.taxStatus)

  return (
    <section aria-label="Your vehicle" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="rounded border-2 border-slate-900 bg-[#F7C300] px-2 py-0.5 text-sm font-black tracking-wider text-black"
          style={{ fontFamily: "'Arial Black', sans-serif" }}
        >
          {reg}
        </span>
        {vehicle && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Vehicle found
          </span>
        )}
      </div>

      {title && <h2 className="mt-3 break-words text-xl font-bold uppercase leading-tight text-slate-900 sm:text-2xl dark:text-white">{title}</h2>}

      {fields.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {fields.map((f) => (
            <div key={f.label} className="min-w-0">
              <dt className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <f.icon className="h-3.5 w-3.5 shrink-0" aria-hidden /> {f.label}
              </dt>
              <dd className="mt-0.5 break-words text-sm font-bold uppercase text-slate-900 dark:text-white">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {(motText || taxText) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {motText && (
            <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${motBad ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {motText}
            </span>
          )}
          {taxText && (
            <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${taxBad ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"}`}>
              <Receipt className="h-3.5 w-3.5" aria-hidden /> {taxText}
            </span>
          )}
        </div>
      )}
    </section>
  )
}
