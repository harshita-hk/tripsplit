'use client'

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { dayLabel, formatDay } from '@/components/shared/dates'
import { card } from '@/components/shared/ui'
import { formatMoney } from '@/lib/money/format'
import { tooltipStyle } from './chartStyle'

export function DailyChart({
  byDay,
  startDate,
  currency,
}: {
  byDay: { day: string; amount: number }[]
  startDate: string
  currency: string
}) {
  const data = byDay.map((d) => ({ ...d, label: formatDay(d.day) }))
  const peak = [...byDay].sort((a, b) => b.amount - a.amount)[0]
  return (
    <section className={`${card} p-4`}>
      <h2 className="font-extrabold">By day</h2>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
            <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--muted)' }} formatter={(v) => [formatMoney(Number(v), currency), 'Spent']} />
            <Bar dataKey="amount" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {peak && (
        <p className="mt-2 text-sm text-muted-foreground">
          Peak: {dayLabel(peak.day, startDate)} · {formatMoney(peak.amount, currency)}
        </p>
      )}
    </section>
  )
}
