import { Check, Plus, UtensilsCrossed } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IdeaSection, type IdeaAction } from './IdeaSection'

const chip = 'flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 py-1.5 text-left font-medium text-accent-soft-fg'

/** Dishes as chips; tapping one saves it to the stop's notes. */
export function FoodChips({ items, action, busy }: { items: string[]; action?: IdeaAction; busy: boolean }) {
  if (!items.length) return null
  return (
    <IdeaSection Icon={UtensilsCrossed} title={`Local food (${items.length})`}>
      <ul className="flex flex-wrap gap-2">
        {items.map((dish) => {
          if (!action)
            return (
              <li key={dish} className={chip}>
                {dish}
              </li>
            )
          const added = action.added(dish)
          return (
            <li key={dish}>
              <button
                type="button"
                disabled={added || busy}
                aria-label={added ? `${dish} added` : action.name(dish)}
                onClick={() => action.run(dish)}
                className={cn(chip, added ? 'border border-current' : 'disabled:opacity-60')}
              >
                {dish}
                {added ? (
                  <Check className="size-4 shrink-0" aria-hidden />
                ) : (
                  <Plus className="size-4 shrink-0" aria-hidden />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </IdeaSection>
  )
}
