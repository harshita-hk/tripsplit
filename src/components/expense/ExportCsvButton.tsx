'use client'

import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TripExpense, TripMember } from '@/lib/data'
import { expensesToCsv } from '@/lib/export/csv'

export function ExportCsvButton({
  expenses,
  members,
  currency,
  tripName,
}: {
  expenses: TripExpense[]
  members: TripMember[]
  currency: string
  tripName: string
}) {
  function download() {
    // the BOM makes Excel read the file as UTF-8
    const blob = new Blob(['﻿', expensesToCsv(expenses, members, currency)], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${tripName.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'trip'}-expenses.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <Button
      variant="outline"
      size="icon-lg"
      className="rounded-md"
      aria-label="Export CSV"
      title="Export CSV"
      disabled={expenses.length === 0}
      onClick={download}
    >
      <Download />
    </Button>
  )
}
