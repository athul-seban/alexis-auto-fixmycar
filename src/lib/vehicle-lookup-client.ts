"use client"

import type { LookedUpVehicle } from "@/components/shared/VehicleLookup"
import { normaliseVrm } from "@/lib/portal/vrm"

// One lookup per registration per browser tab. Every /api/vehicle-lookup call costs rate-limit database writes and a
// metered DVSA/DVLA request, and the home search and the search results page would otherwise look the same car up twice.
const KEY = "qmg:vehicle:"
const inflight = new Map<string, Promise<LookedUpVehicle | null>>()

function read(reg: string): LookedUpVehicle | null | undefined {
  try {
    const raw = sessionStorage.getItem(KEY + reg)
    return raw === null ? undefined : (JSON.parse(raw) as LookedUpVehicle | null)
  } catch {
    return undefined
  }
}

export function lookupVehicleCached(registration: string): Promise<LookedUpVehicle | null> {
  const reg = normaliseVrm(registration)
  const cached = read(reg)
  if (cached !== undefined) return Promise.resolve(cached)
  const pending = inflight.get(reg)
  if (pending) return pending
  const p = fetch(`/api/vehicle-lookup?reg=${encodeURIComponent(reg)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const v = d?.found && d.vehicle ? (d.vehicle as LookedUpVehicle) : null
      // Remember "not found" too, but not errors (d === null), so a temporary failure can be retried.
      if (d) {
        try {
          sessionStorage.setItem(KEY + reg, JSON.stringify(v))
        } catch {}
      }
      return v
    })
    .catch(() => null)
    .finally(() => inflight.delete(reg))
  inflight.set(reg, p)
  return p
}
