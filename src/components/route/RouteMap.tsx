'use client'

import dynamic from 'next/dynamic'
import { MapPinOff } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { mapBox } from '@/components/shared/ui'
import type { TravelMode } from '@/lib/data'

export type MapStop = {
  id: string
  name: string
  lat: number | null
  lng: number | null
  mode_from_prev: TravelMode | null
}

// Leaflet touches `window` on import, so the canvas is client-only.
const RouteMapCanvas = dynamic(() => import('./RouteMapCanvas'), {
  ssr: false,
  loading: () => <Skeleton className={`${mapBox} rounded-lg`} />,
})

export function MapUnavailable({ reason }: { reason: string }) {
  return (
    <div className={`${mapBox} flex flex-col items-center justify-center gap-1 rounded-lg border bg-muted text-center`}>
      <MapPinOff className="size-6 text-muted-foreground" />
      <p className="font-bold">Map unavailable</p>
      <p className="px-6 text-xs text-muted-foreground">{reason}</p>
    </div>
  )
}

export function RouteMap({ stops }: { stops: MapStop[] }) {
  const located = stops.filter(
    (s): s is MapStop & { lat: number; lng: number } => s.lat !== null && s.lng !== null,
  )
  if (located.length === 0) return <MapUnavailable reason="No locations found for these stops yet." />
  return <RouteMapCanvas stops={located} />
}
