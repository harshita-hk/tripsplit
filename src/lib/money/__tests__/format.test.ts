import { describe, expect, it } from 'vitest'
import { formatMoney } from '../format'

const norm = (s: string) => s.replace(/ /g, ' ')

describe('formatMoney', () => {
  it('formats whole rupees without decimals using Indian grouping', () => {
    expect(norm(formatMoney(900000, 'INR'))).toBe('₹9,000')
    expect(norm(formatMoney(12345678900, 'INR'))).toBe('₹12,34,56,789')
  })
  it('shows paise when present', () => {
    expect(norm(formatMoney(123456, 'INR'))).toBe('₹1,234.56')
    expect(norm(formatMoney(5, 'INR'))).toBe('₹0.05')
  })
  it('formats negatives', () => {
    expect(norm(formatMoney(-123456, 'INR'))).toBe('-₹1,234.56')
  })
})
