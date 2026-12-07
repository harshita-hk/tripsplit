'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { CATEGORY_META } from '@/components/shared/meta'
import { card } from '@/components/shared/ui'
import { formatMoney } from '@/lib/money/format'
import { CATEGORIES, type Category } from '@/lib/money/types'
import { tooltipStyle } from './chartStyle'

export function CategoryChart({
  byCategory,
  total,
  currency,
}: {
  byCategory: Record<Category, number>
  total: number
  currency: string
}) {
  const data = CATEGORIES.filter((c) => byCategory[c] > 0)
    .map((c) => ({ ...CATEGORY_META[c], value: byCategory[c] }))
    .sort((a, b) => b.value - a.value)
  return (
    <section className={`${card} p-4`}>
      <h2 className="font-extrabold">By category</h2>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius={44} outerRadius={70} stroke="var(--card)" isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.label} fill={d.color} />
              ))}
            </Pie>
            <Tooltip {...tooltipStyle} formatter={(v) => formatMoney(Number(v), currency)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: d.color }} />
            <span className="flex-1">{d.label}</span>
            <span className="font-bold">{formatMoney(d.value, currency)}</span>
            <span className="w-10 text-right text-muted-foreground">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
