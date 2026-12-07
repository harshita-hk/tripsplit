import { describe, expect, it } from 'vitest'
import { DbError, ERROR_MESSAGES, toDbError } from '../rpc'

describe('toDbError', () => {
  it.each(['conflict', 'not_admin', 'not_member', 'ineligible', 'sum_mismatch', 'trip_closed', 'not_found', 'invalid'] as const)(
    'maps %s',
    (code) => {
      const e = toDbError({ message: code })
      expect(e).toBeInstanceOf(DbError)
      expect(e.code).toBe(code)
      expect(e.message).toBe(ERROR_MESSAGES[code])
    },
  )
  it('falls back to unknown', () => {
    expect(toDbError({ message: 'boom' }).code).toBe('unknown')
    expect(toDbError(null).code).toBe('unknown')
  })
})
