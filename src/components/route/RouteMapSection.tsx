'use client'

import { useEffect, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { mapBox } from '@/components/shared/ui'
import type { TravelMode } from '@/lib/data'
import { geocode, type LatLng } from '@/lib/geo/geocode'
import { RouteMap } from './RouteMap'

type SectionStop = {
  id: string
  name: string
  modeFromPrev: TravelMode | null
  lat?: number | null
  lng?: number | null
}

/** RouteMap for the app's stop shape: looks up coordinates for stops that have none. */
export function RouteMapSection({ stops }: { stops: SectionStop[] }) {
  const [found, setFound] = useState<Record<string, LatLng | null>>({})
  const missing = stops.filter((s) => s.lat == null && !(s.name in found)).map((s) => s.name)
  const key = [...new Set(missing)].join('\n')

  useEffect(() => {
    if (!key) return
    let live = true
    for (const name of key.split('\n'))
      geocode(name).then((position) => {
        if (live) setFound((f) => ({ ...f, [name]: position }))
      })
    return () => {
      live = false
    }
  }, [key])

  const mapped = stops.map((s) => ({
    id: s.id,
    name: s.name,
    lat: s.lat ?? found[s.name]?.lat ?? null,
    lng: s.lng ?? found[s.name]?.lng ?? null,
    mode_from_prev: s.modeFromPrev,
  }))
  if (key && mapped.every((s) => s.lat === null)) return <Skeleton className={`${mapBox} rounded-lg`} />
  return <RouteMap stops={mapped} />
}
