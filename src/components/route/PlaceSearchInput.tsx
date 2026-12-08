'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Building2, Landmark, Map as MapIcon, MapPin, Plane, TrainFront, type LucideIcon } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { LatLng } from '@/lib/geo/geocode'
import { searchPlaces, type PlaceKind, type PlaceResult } from '@/lib/geo/placeSearch'
import { cn } from '@/lib/utils'

const DEBOUNCE_MS = 300
const MIN_CHARS = 3

const KIND_ICON: Record<PlaceKind, LucideIcon> = {
  city: Building2,
  region: MapIcon,
  station: TrainFront,
  airport: Plane,
  poi: Landmark,
  place: MapPin,
}

type Status = 'idle' | 'loading' | 'done'

/**
 * Text field with place suggestions (Photon / OpenStreetMap). Free text is always allowed:
 * `onChange` reports every keystroke, `onSelect` fires only when a suggestion is chosen.
 */
export function PlaceSearchInput({
  value,
  onChange,
  onSelect,
  bias,
  label = 'Place',
  placeholder,
  className,
  inputClassName,
  autoFocus,
}: {
  value: string
  onChange: (text: string) => void
  onSelect: (place: PlaceResult) => void
  /** where to rank results near, e.g. the previous stop */
  bias?: LatLng
  label?: string
  placeholder?: string
  className?: string
  inputClassName?: string
  autoFocus?: boolean
}) {
  const uid = useId()
  const listId = `${uid}-list`
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [active, setActive] = useState(-1)
  const touched = useRef(false) // no search until the user types: an existing value must not pop the list open
  const skipNext = useRef(false) // set after choosing a suggestion so its text does not trigger a new search
  const biasLat = bias?.lat
  const biasLng = bias?.lng

  useEffect(() => {
    if (!touched.current) return
    if (skipNext.current) {
      skipNext.current = false
      return
    }
    const text = value.trim()
    if (text.length < MIN_CHARS) {
      setResults([])
      setStatus('idle')
      return
    }
    setStatus('loading')
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const found = await searchPlaces(text, {
        signal: controller.signal,
        bias: biasLat !== undefined && biasLng !== undefined ? { lat: biasLat, lng: biasLng } : undefined,
      })
      if (controller.signal.aborted) return
      setResults(found)
      setActive(-1)
      setStatus('done')
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort() // a newer keystroke supersedes this request
    }
  }, [value, biasLat, biasLng])

  const text = value.trim()
  const showPanel = open && text.length >= MIN_CHARS
  const optionId = (i: number) => `${uid}-opt-${i}`

  function choose(place: PlaceResult) {
    skipNext.current = true
    onChange(place.name)
    onSelect(place)
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (results.length === 0) return
      e.preventDefault()
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + step + results.length) % results.length)
    } else if (e.key === 'Enter') {
      if (showPanel && active >= 0 && results[active]) {
        e.preventDefault() // choose the suggestion instead of submitting the form
        choose(results[active])
      }
    } else if (e.key === 'Escape' && showPanel) {
      e.stopPropagation() // close the list, not the sheet around it
      e.nativeEvent.stopImmediatePropagation()
      setOpen(false)
      setActive(-1)
    }
  }

  return (
    <div className={cn('relative', className)}>
      <Input
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        className={inputClassName}
        onChange={(e) => {
          touched.current = true
          onChange(e.target.value)
          setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showPanel && (
        <div
          // keep focus in the input while clicking inside the panel
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-md"
        >
          <ul id={listId} role="listbox" aria-label="Suggested places" className="max-h-64 overflow-y-auto p-1">
            {results.map((place, i) => {
              const Icon = KIND_ICON[place.kind]
              return (
                <li
                  key={place.id}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  onClick={() => choose(place)}
                  onMouseMove={() => setActive(i)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5',
                    i === active && 'bg-muted',
                  )}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{place.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{place.label}</span>
                  </span>
                </li>
              )
            })}
          </ul>
          {status === 'loading' && (
            <p role="status" className="px-3 py-2.5 text-sm text-muted-foreground">
              Searching…
            </p>
          )}
          {status === 'done' && results.length === 0 && (
            <p role="status" className="px-3 py-2.5 text-sm text-muted-foreground">
              No matches — you can still use “{text}”
            </p>
          )}
          <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">
            Search ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
              OpenStreetMap contributors
            </a>{' '}
            /{' '}
            <a href="https://photon.komoot.io" target="_blank" rel="noreferrer" className="underline">
              Photon
            </a>
          </p>
        </div>
      )}
    </div>
  )
}
