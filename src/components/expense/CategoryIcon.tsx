import { CATEGORY_META } from '@/components/shared/meta'
import type { Category } from '@/lib/money/types'

export function CategoryIcon({ category }: { category: Category }) {
  const { Icon } = CATEGORY_META[category]
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-fg">
      <Icon className="size-5" />
    </span>
  )
}
