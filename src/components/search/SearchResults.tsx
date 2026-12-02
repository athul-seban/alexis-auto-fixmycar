"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Search, MapPin, Car, Shield, AlertCircle, SlidersHorizontal, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { GarageCard } from "@/components/search/GarageCard"
import { VehicleDetailsCard } from "@/components/search/VehicleDetailsCard"
import { PriceGuidanceNote } from "@/components/search/PriceGuidanceNote"
import { Pagination } from "@/components/ui/pagination"
import { useUrlParams } from "@/hooks/use-url-params"
import { SEARCH_SERVICE_OPTIONS } from "@/lib/service-options"
import type { GarageListItem } from "@/types"
import { errorMessage, isAbortError } from "@/lib/errors"

const serviceOptions = [{ value: "", label: "All Services" }, ...SEARCH_SERVICE_OPTIONS]

// A postcode-shaped query (e.g. "SW1A", "M1") starts with 1-2 letters then a digit.
const POSTCODE_PATTERN = /^[A-Za-z]{1,2}d/

const PAGE_SIZE = 20

export function SearchResults() {
  // The URL is the source of truth for every filter, so a search can be shared, refreshed and navigated back to.
  const { searchParams, setParams } = useUrlParams()

  const location = searchParams.get("location") ?? ""
  const serviceType = searchParams.get("service") ?? ""
  const registration = searchParams.get("reg") ?? ""
  const vehicleParams = new URLSearchParams()
  for (const k of ["make", "model", "year", "fuel"]) {
    const v = searchParams.get(k)
    if (v) vehicleParams.set(k, v)
  }
  const vehicleLabel = [searchParams.get("make"), searchParams.get("model")].filter(Boolean).join(" ")
  const vehicleExtra = [searchParams.get("year"), searchParams.get("fuel")].filter(Boolean).join(", ")
  const mobileOnly = searchParams.get("mobile") === "true"
  const verifiedOnly = searchParams.get("verified") === "true"
  const minRating = searchParams.get("minRating") ?? ""
  const sortBy = searchParams.get("sort") ?? "best"
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1") || 1)

  // The location box commits on submit, not on every keystroke (which used to refetch each time).
  const [locationInput, setLocationInput] = useState(location)
  const [syncedLocation, setSyncedLocation] = useState(location)
  if (syncedLocation !== location) {
    // Back/forward changed the URL: bring the box with it.
    setSyncedLocation(location)
    setLocationInput(location)
  }

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const [garages, setGarages] = useState<GarageListItem[]>([])
  const [total, setTotal] = useState(0)
  // Below `lg` the filters sit behind a toggle so results aren't pushed off-screen.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeFilters = [sortBy !== "best", !!minRating, verifiedOnly, mobileOnly].filter(Boolean).length

  useEffect(() => {
    const controller = new AbortController()

    async function fetchGarages() {
      setLoading(true)
      setError("")
      try {
        const params = new URLSearchParams()
        if (location) {
          if (POSTCODE_PATTERN.test(location.trim())) params.set("postcode", location.trim())
          else params.set("city", location.trim())
        }
        if (serviceType) params.set("service", serviceType)
        if (mobileOnly) params.set("mobile", "true")
        if (verifiedOnly) params.set("verified", "true")
        if (minRating) params.set("minRating", minRating)
        if (sortBy) params.set("sort", sortBy)
        params.set("page", String(page))
        params.set("limit", String(PAGE_SIZE))

        const res = await fetch(`/api/garages?${params.toString()}`, { signal: controller.signal })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load garages")
        setGarages(data.garages)
        setTotal(data.total)
      } catch (err) {
        if (!isAbortError(err)) setError(errorMessage(err, "Failed to load garages"))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    fetchGarages()
    return () => controller.abort()
  }, [location, serviceType, mobileOnly, verifiedOnly, minRating, sortBy, page, reloadKey])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    // Only the search bar's own fields change; the sidebar filters and sort carry over.
    setParams({ location: locationInput.trim(), service: serviceType }, { resetPage: true })
  }

  return (
    <div>
      {/* Search Bar */}
      <div className="bg-[#1E3A5F] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <form onSubmit={handleSearch}>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Postcode or town"
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-white dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                />
              </div>
              <div className="flex-1 relative">
                <Car className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  aria-label="Service needed"
                  value={serviceType}
                  onChange={(e) => setParams({ service: e.target.value }, { resetPage: true })}
                  className="w-full h-11 pl-10 pr-4 rounded-lg bg-white dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316] appearance-none cursor-pointer"
                >
                  {serviceOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <Button type="submit" className="h-11 gap-2">
                <Search className="h-4 w-4" />
                Search
              </Button>
            </div>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {registration && (
          <div className="mb-6">
            <VehicleDetailsCard
              registration={registration}
              fallback={{ make: searchParams.get("make"), model: searchParams.get("model"), year: searchParams.get("year"), fuel: searchParams.get("fuel") }}
            />
          </div>
        )}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar Filters */}
          <aside className="lg:w-64 flex-shrink-0">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="search-filters"
              className="lg:hidden w-full flex items-center justify-between gap-2 h-11 px-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                Filters &amp; sort
                {activeFilters > 0 && (
                  <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#C2410C] text-white text-xs font-bold">
                    {activeFilters}
                  </span>
                )}
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
            </button>
            <div
              id="search-filters"
              className={`${filtersOpen ? "mt-3" : "hidden"} lg:mt-0 lg:block bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-white/10 p-5 lg:sticky lg:top-24`}
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-slate-900 dark:text-white">Filters</h2>
                <button
                  type="button"
                  onClick={() => setParams({ mobile: null, verified: null, minRating: null, sort: null }, { resetPage: true })}
                  className="text-xs text-[#C2410C] dark:text-[#F97316] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>

              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Sort by</h3>
                  <select
                    aria-label="Sort by"
                    value={sortBy}
                    onChange={(e) => setParams({ sort: e.target.value === "best" ? null : e.target.value }, { resetPage: true })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] cursor-pointer"
                  >
                    <option value="best">Best match</option>
                    <option value="rating">Highest Rated</option>
                    <option value="reviews">Most Reviewed</option>
                    <option value="bookings">Most Booked</option>
                  </select>
                </div>

                <div className="border-t border-gray-100 dark:border-white/10 pt-4">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Minimum Rating</h3>
                  <select
                    aria-label="Minimum rating"
                    value={minRating}
                    onChange={(e) => setParams({ minRating: e.target.value }, { resetPage: true })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F] cursor-pointer"
                  >
                    <option value="">Any rating</option>
                    <option value="4.5">4.5+ stars</option>
                    <option value="4">4+ stars</option>
                    <option value="3.5">3.5+ stars</option>
                  </select>
                </div>

                <div className="border-t border-gray-100 dark:border-white/10 pt-4">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Garage Type</h3>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={verifiedOnly}
                        onChange={(e) => setParams({ verified: e.target.checked ? "true" : null }, { resetPage: true })}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-[#1E3A5F] cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                        <Shield className="h-3.5 w-3.5 text-blue-500" />
                        Verified only
                      </div>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mobileOnly}
                        onChange={(e) => setParams({ mobile: e.target.checked ? "true" : null }, { resetPage: true })}
                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-[#1E3A5F] cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-300">
                        <Car className="h-3.5 w-3.5 text-purple-500" />
                        Mobile mechanic
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Results */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <span className="font-bold text-slate-900 dark:text-white">{total}</span> {total === 1 ? "garage" : "garages"} found
                {location && <span className="text-slate-500 dark:text-slate-400"> near <strong>{location}</strong></span>}
              </p>
            </div>

            {registration && (
              <p className="mb-4 rounded-lg bg-blue-50 px-3 py-2 text-sm text-slate-700 dark:bg-white/5 dark:text-slate-300">
                Quotes for <strong className="font-mono">{registration.toUpperCase()}</strong>
                {vehicleLabel && (
                  <>
                    {" "}
                    <strong>{vehicleLabel}</strong>
                    {vehicleExtra && ` (${vehicleExtra})`}
                  </>
                )}
                .{" "}
                <Link
                  href={`/post-job?reg=${encodeURIComponent(registration)}${serviceType ? `&service=${serviceType}` : ""}${vehicleParams.size ? `&${vehicleParams.toString()}` : ""}`}
                  className="font-semibold text-[#1E3A5F] underline dark:text-orange-300"
                >
                  Post it once and get several quotes
                </Link>
              </p>
            )}

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-40 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-white/10 animate-pulse" />
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-white/10">
                <AlertCircle className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">Something went wrong</h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">{error}</p>
                <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Retry</Button>
              </div>
            ) : garages.length === 0 ? (
              <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-white/10">
                <Search className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">No garages found</h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm">Try adjusting your filters or searching a different location.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {serviceType && <PriceGuidanceNote service={serviceType} city={location.trim() && !POSTCODE_PATTERN.test(location.trim()) ? location.trim() : undefined} />}
                {garages.map((garage) => (
                  <GarageCard key={garage.id} garage={garage} service={serviceType || undefined} reg={registration || undefined} />
                ))}
                {total > PAGE_SIZE && (
                  <Pagination
                    page={page}
                    pageSize={PAGE_SIZE}
                    total={total}
                    onPageChange={(p) => {
                      setParams({ page: p > 1 ? p : null })
                      window.scrollTo({ top: 0, behavior: "smooth" })
                    }}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
