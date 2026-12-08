import { CATEGORY_META } from '@/components/shared/meta'
import { CATEGORIES, type Category } from '@/lib/money/types'
import { cn } from '@/lib/utils'

export function CategoryPicker({ value, onChange }: { value: Category; onChange: (category: Category) => void }) {
  return (
    <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
      {CATEGORIES.map((c) => {
        const { label, Icon } = CATEGORY_META[c]
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === c}
            onClick={() => onChange(c)}
            className={cn(
              'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold',
              value === c ? 'bg-primary text-primary-foreground' : 'bg-muted',
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        )
      })}
    </div>
  )
}
