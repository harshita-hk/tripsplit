import { describe, expect, it } from 'vitest'
import { isValidVpa, upiLink } from '../upi'

const base = { vpa: 'aman@okbank', name: 'Aman', amountMinor: 290000, note: 'Rajasthan Trip' }

describe('upiLink', () => {
  it('builds a link with rupees to two decimals', () => {
    expect(upiLink(base)).toBe(
      'upi://pay?pa=aman@okbank&pn=Aman&am=2900.00&cu=INR&tn=Rajasthan%20Trip',
    )
    expect(upiLink({ ...base, amountMinor: 5 })).toContain('am=0.05&')
    expect(upiLink({ ...base, amountMinor: 123450 })).toContain('am=1234.50&')
  })

  it('encodes characters that would add parameters', () => {
    expect(upiLink({ ...base, name: 'A&am=1' })).toContain('pn=A%26am%3D1&am=2900.00')
  })

  it('rejects bad IDs and amounts', () => {
    expect(isValidVpa('aman@okbank&am=1')).toBe(false)
    expect(() => upiLink({ ...base, vpa: 'nobody' })).toThrow()
    expect(() => upiLink({ ...base, amountMinor: 0 })).toThrow()
    expect(() => upiLink({ ...base, amountMinor: 10.5 })).toThrow()
  })
})
