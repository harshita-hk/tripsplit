'use client'

import { MODE_META } from '@/components/shared/meta'
import { TRAVEL_MODES, type TravelMode } from '@/lib/data'
import { cn } from '@/lib/utils'

export function ModePicker({
  value,
  onChange,
}: {
  value: TravelMode | null
  onChange: (mode: TravelMode) => void
}) {
  return (
    <div role="radiogroup" aria-label="Travel mode" className="grid grid-cols-3 gap-2">
      {TRAVEL_MODES.map((mode) => {
        const { label, Icon } = MODE_META[mode]
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            onClick={() => onChange(mode)}
            className={cn(
              'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-center text-xs font-bold',
              value === mode ? 'border-primary bg-primary text-primary-foreground' : 'bg-card',
            )}
          >
            <Icon className="size-5" />
            {label}
          </button>
        )
      })}
    </div>
  )
}
