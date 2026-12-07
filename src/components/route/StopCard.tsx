'use client'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Flag, GripVertical, MapPin, Pencil } from 'lucide-react'
import { stayText } from '@/components/shared/dates'
import type { Stop } from '@/lib/data'
import { cn } from '@/lib/utils'

export function StopCard({
  stop,
  end,
  readOnly,
  onEdit,
}: {
  stop: Stop
  end: 'start' | 'finish' | null
  readOnly: boolean
  onEdit: () => void
}) {
  const fixed = end !== null || readOnly
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: stop.id, disabled: fixed })
  const EndIcon = end === 'finish' ? Flag : MapPin

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('flex items-center gap-2 rounded-2xl border bg-card p-3', isDragging && 'relative z-10 shadow-xl')}
    >
      {fixed ? (
        <span className="flex size-9 items-center justify-center text-muted-foreground">
          <EndIcon className="size-4" />
        </span>
      ) : (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${stop.name}`}
          className="flex size-9 cursor-grab touch-none items-center justify-center text-muted-foreground"
        >
          <GripVertical className="size-5" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-extrabold">{stop.name}</p>
        <p className="text-xs text-muted-foreground">
          {end === 'start' ? 'Start · ' : end === 'finish' ? 'End · ' : ''}
          {stayText(stop.arriveAt, stop.departAt)}
        </p>
        {stop.notes && <p className="truncate text-xs">{stop.notes}</p>}
      </div>
      {!readOnly && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${stop.name}`}
          className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
        >
          <Pencil className="size-4" />
        </button>
      )}
    </div>
  )
}
