'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { BottomSheet } from '@/components/shared/BottomSheet'
import { Field } from '@/components/shared/Field'
import { accentCta, field } from '@/components/shared/ui'
import { useTripMutation } from '@/hooks/useTripMutation'
import type { Stop, TravelMode } from '@/lib/data'
import { geocode, type LatLng } from '@/lib/geo/geocode'
import { appendNote } from '@/lib/route/ideas'
import { ModePicker } from './ModePicker'
import { PlaceSearchInput } from './PlaceSearchInput'
import { StopSuggestions } from './StopSuggestions'

/** `bias` is where place suggestions should rank nearest: the previous stop's position, when known. */
export type StopDraft =
  | { kind: 'edit'; stop: Stop; removable: boolean; hasLeg: boolean; bias?: LatLng | null }
  | { kind: 'new'; position: number; after: string; before: string; bias?: LatLng | null }

export function StopSheet({
  tripId,
  draft,
  onClose,
  onInserted,
}: {
  tripId: string
  draft: StopDraft
  onClose: () => void
  /** called with the new position so the page can renormalise when gaps get tiny */
  onInserted: (position: number) => void
}) {
  const mutation = useTripMutation(tripId)
  // moves on when an idea is added to the notes, so saving the form afterwards is not a conflict
  const [stop, setStop] = useState(draft.kind === 'edit' ? draft.stop : null)
  const [name, setName] = useState(stop?.name ?? '')
  // set when a suggestion is chosen; only valid while the text still matches it
  const [picked, setPicked] = useState<{ name: string; lat: number; lng: number } | null>(null)
  const [arriveAt, setArriveAt] = useState(stop?.arriveAt ?? '')
  const [departAt, setDepartAt] = useState(stop?.departAt ?? '')
  const [notes, setNotes] = useState(stop?.notes ?? '')
  const [mode, setMode] = useState<TravelMode | null>(stop ? stop.modeFromPrev : 'car')
  const hasLeg = draft.kind === 'new' || draft.hasLeg

  function save(event: React.FormEvent) {
    event.preventDefault()
    const position = draft.kind === 'edit' ? (stop ?? draft.stop).position : draft.position
    mutation.mutate(
      async (r) => {
        // look the place up for the map; a failed lookup saves the stop without a position
        const chosen = picked && name.trim() === picked.name ? picked : null
        const located = stop?.lat != null && name.trim() === stop.name
        const found = chosen ?? (located ? { lat: stop.lat, lng: stop.lng } : await geocode(name))
        return r.upsertStop(tripId, {
          id: stop?.id ?? null,
          version: stop?.version ?? null,
          position,
          name,
          arriveAt: arriveAt || null,
          departAt: departAt || null,
          notes: notes.trim(),
          modeFromPrev: hasLeg ? (mode ?? 'car') : null,
          lat: found?.lat ?? null,
          lng: found?.lng ?? null,
        })
      },
      {
        onSuccess: () => {
          if (draft.kind === 'new') onInserted(position)
          onClose()
        },
        // a conflict means this form is out of date
        onError: (error) => {
          if ((error as { code?: string }).code === 'conflict') onClose()
        },
      },
    )
  }

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={draft.kind === 'edit' ? 'Edit stop' : 'Add stop'}
      description={draft.kind === 'new' ? `Between ${draft.after} and ${draft.before}` : undefined}
    >
      <form onSubmit={save} className="flex flex-col gap-4">
        <Field label="Place">
          <PlaceSearchInput
            autoFocus
            value={name}
            onChange={setName}
            onSelect={(place) => setPicked({ name: place.name, lat: place.lat, lng: place.lng })}
            bias={draft.bias ?? undefined}
            inputClassName={field}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Arrive">
            <Input type="datetime-local" value={arriveAt} onChange={(e) => setArriveAt(e.target.value)} className={field} />
          </Field>
          <Field label="Depart">
            <Input
              type="datetime-local"
              min={arriveAt}
              value={departAt}
              onChange={(e) => setDepartAt(e.target.value)}
              className={field}
            />
          </Field>
        </div>
        <Field label="Notes">
          {/* several lines: each dish added from Ideas gets its own */}
          <textarea
            rows={Math.min(Math.max(notes.split('\n').length, 1), 6)}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${field} h-auto min-h-12 resize-y py-3`}
          />
        </Field>
        {hasLeg && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Getting here by</span>
            <ModePicker value={mode} onChange={setMode} />
          </div>
        )}
        <Button type="submit" disabled={!name.trim() || mutation.isPending} className={accentCta}>
          {mutation.isPending ? 'Saving…' : 'Save stop'}
        </Button>
        {draft.kind === 'edit' && draft.removable && (
          <Button
            type="button"
            variant="destructive"
            className="h-11 rounded-lg font-bold"
            disabled={mutation.isPending}
            onClick={() => {
              if (!window.confirm(`Remove ${draft.stop.name} from the route?`)) return
              mutation.mutate((r) => r.deleteStop(draft.stop.id), { onSuccess: onClose })
            }}
          >
            Remove stop
          </Button>
        )}
      </form>
      {draft.kind === 'edit' && (
        <StopSuggestions
          tripId={tripId}
          stop={stop ?? draft.stop}
          onNoteAdded={(saved, line) => {
            setStop(saved)
            // keeps whatever else is being typed in the form
            setNotes((current) => appendNote(current, line))
          }}
        />
      )}
    </BottomSheet>
  )
}
