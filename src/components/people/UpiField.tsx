'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/shared/Field'
import { card, field } from '@/components/shared/ui'
import { isValidVpa } from '@/lib/upi'

export function UpiField({
  saved,
  saving,
  onSave,
}: {
  saved: string
  saving: boolean
  onSave: (vpa: string | null) => void
}) {
  const [value, setValue] = useState(saved)
  const trimmed = value.trim()
  const invalid = trimmed !== '' && !isValidVpa(trimmed)

  return (
    <form
      className={`${card} flex flex-col gap-2 p-4`}
      onSubmit={(e) => {
        e.preventDefault()
        if (!invalid) onSave(trimmed || null)
      }}
    >
      <Field label="Your UPI ID">
        <div className="flex gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="name@bank"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={invalid}
            className={field}
          />
          <Button
            type="submit"
            className="h-12 rounded-lg px-4 font-bold"
            disabled={saving || invalid || trimmed === saved}
          >
            Save
          </Button>
        </div>
      </Field>
      <p className={`text-xs ${invalid ? 'font-semibold text-danger' : 'text-muted-foreground'}`}>
        {invalid
          ? 'A UPI ID looks like name@bank.'
          : 'Optional. Trip members see it and can pay you from the settlement list.'}
      </p>
    </form>
  )
}
