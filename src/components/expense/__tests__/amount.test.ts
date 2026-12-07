import { describe, expect, it } from 'vitest'
import { amountText, parseAmount } from '../amount'

describe('parseAmount', () => {
  it('reads rupees and paise exactly', () => {
    expect(parseAmount('2,400')).toBe(240000)
    expect(parseAmount('0.29')).toBe(29)
    expect(parseAmount('1.5')).toBe(150)
    expect(parseAmount('.5')).toBe(50)
  })
  it('rejects junk', () => {
    for (const bad of ['', '.', '-1', '1.234', 'abc']) expect(parseAmount(bad)).toBeNull()
  })
  it('round trips', () => {
    expect(parseAmount(amountText(123405))).toBe(123405)
  })
})
