import { Check, Map as MapIcon, MapPin, Plus } from 'lucide-react'
import { searchUrl } from '@/lib/maps/googleMapsUrls'
import { cn } from '@/lib/utils'
import { IdeaSection, type IdeaAction } from './IdeaSection'

function PlaceIdeaRow({
  place,
  near,
  action,
  busy,
}: {
  place: string
  near: string
  action?: IdeaAction
  busy: boolean
}) {
  const added = action?.added(place)
  return (
    <li className="flex min-h-14 items-center gap-2 rounded-lg border bg-muted/50 py-1.5 pr-1 pl-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-soft-fg">
        <MapPin className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 font-medium break-words">{place}</span>
      {action && (
        <button
          type="button"
          disabled={added || busy}
          aria-label={added ? `${place} added` : action.name(place)}
          onClick={() => action.run(place)}
          className={cn(
            'flex h-10 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold',
            added ? 'text-success' : 'border bg-card text-accent-text disabled:opacity-50',
          )}
        >
          {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
          {added ? 'Added' : 'Add to route'}
        </button>
      )}
      <a
        href={searchUrl({ name: `${place}, ${near}` })}
        target="_blank"
        rel="noopener"
        aria-label={`Find ${place} on Google Maps`}
        className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <MapIcon className="size-4" aria-hidden />
      </a>
    </li>
  )
}

/** One card per place. `action` is left out when nothing can be added (closed trip). */
export function PlaceIdeas({ items, near, action, busy }: { items: string[]; near: string; action?: IdeaAction; busy: boolean }) {
  if (!items.length) return null
  return (
    <IdeaSection Icon={MapPin} title={`Places to visit (${items.length})`}>
      <ul className="flex flex-col gap-2">
        {items.map((place) => (
          <PlaceIdeaRow key={place} place={place} near={near} action={action} busy={busy} />
        ))}
      </ul>
    </IdeaSection>
  )
}
