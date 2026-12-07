'use client'

import { useEffect, useMemo, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import type { TravelMode } from '@/lib/data'
import { MapUnavailable, type MapStop } from './RouteMap'
import 'leaflet/dist/leaflet.css'
import './route-map.css'

type Located = MapStop & { lat: number; lng: number }

const LINES: Record<TravelMode, { color: string; weight: number; dashArray?: string }> = {
  car: { color: 'var(--chart-2)', weight: 4 },
  bus: { color: 'var(--chart-3)', weight: 4 },
  train: { color: 'var(--chart-1)', weight: 5, dashArray: '14 4' },
  flight: { color: 'var(--chart-4)', weight: 3, dashArray: '4 9' },
  bike: { color: 'var(--chart-5)', weight: 4 },
  walk: { color: 'var(--chart-5)', weight: 3, dashArray: '1 7' },
}

const numberIcon = (n: number) =>
  L.divIcon({
    className: 'route-pin',
    html: `<span>${n}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })

function FitBounds({ stops }: { stops: Located[] }) {
  const map = useMap()
  const key = stops.map((s) => `${s.lat},${s.lng}`).join('|')
  useEffect(() => {
    const points = key.split('|').map((p) => p.split(',').map(Number) as [number, number])
    // no animation: stops arrive one by one, and an interrupted zoom leaves the map half-scaled
    if (points.length === 1) map.setView(points[0], 10, { animate: false })
    else map.fitBounds(points, { padding: [28, 28], animate: false })
  }, [map, key])
  return null
}

export default function RouteMapCanvas({ stops }: { stops: Located[] }) {
  const [tiles, setTiles] = useState({ loaded: false, failed: 0 })
  const events = useMemo(
    () => ({
      tileload: () => setTiles((t) => (t.loaded ? t : { ...t, loaded: true })),
      tileerror: () => setTiles((t) => ({ ...t, failed: t.failed + 1 })),
    }),
    [],
  )
  if (!tiles.loaded && tiles.failed >= 4)
    return <MapUnavailable reason="Map tiles could not be loaded." />

  return (
    // isolate keeps Leaflet's high z-indexes below the tab bar and sheets
    <div className="relative isolate z-0 h-56 w-full overflow-hidden rounded-lg border">
      <MapContainer
        center={[stops[0].lat, stops[0].lng]}
        zoom={6}
        scrollWheelZoom={false}
        className="route-map h-full w-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          className="route-tiles"
          eventHandlers={events}
        />
        {stops.slice(1).map((stop, i) => {
          const mode = stop.mode_from_prev ?? 'car'
          return (
            <Polyline
              key={`${stop.id}-${mode}`}
              positions={[
                [stops[i].lat, stops[i].lng],
                [stop.lat, stop.lng],
              ]}
              pathOptions={LINES[mode]}
            />
          )
        })}
        {stops.map((stop, i) => (
          <Marker key={`${stop.id}-${i}`} position={[stop.lat, stop.lng]} icon={numberIcon(i + 1)} title={stop.name}>
            <Tooltip direction="top" offset={[0, -12]}>
              {stop.name}
            </Tooltip>
          </Marker>
        ))}
        <FitBounds stops={stops} />
      </MapContainer>
    </div>
  )
}
