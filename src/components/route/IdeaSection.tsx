import type { LucideIcon } from 'lucide-react'

export type IdeaAction = {
  /** what a screen reader hears, naming the item */
  name: (item: string) => string
  added: (item: string) => boolean
  run: (item: string) => void
}

export function IdeaSection({ Icon, title, children }: { Icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-base font-semibold">
        <Icon className="size-4.5 text-accent-text" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  )
}
