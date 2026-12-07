import { describe, expect, it } from 'vitest'
import { equalSplit, validateExact } from '../split'

const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0)

describe('equalSplit', () => {
  it('gives the remainder paise to the first members', () => {
    const shares = equalSplit(100, ['a', 'b', 'c'])
    expect(shares).toEqual([
      { memberId: 'a', amount: 34 },
      { memberId: 'b', amount: 33 },
      { memberId: 'c', amount: 33 },
    ])
    expect(sum(shares)).toBe(100)
  })

  it('handles total smaller than member count', () => {
    expect(equalSplit(1, ['a', 'b']).map((s) => s.amount)).toEqual([1, 0])
  })

  it('sorts by member id regardless of input order', () => {
    const shares = equalSplit(100, ['c', 'a', 'b'])
    expect(shares.map((s) => s.memberId)).toEqual(['a', 'b', 'c'])
    expect(shares[0].amount).toBe(34)
  })

  it('does not mutate its input', () => {
    const ids = ['b', 'a']
    equalSplit(10, ids)
    expect(ids).toEqual(['b', 'a'])
  })

  it('splits zero total into zero shares', () => {
    expect(equalSplit(0, ['a', 'b']).map((s) => s.amount)).toEqual([0, 0])
  })

  it('throws on empty list', () => {
    expect(() => equalSplit(10, [])).toThrow()
  })

  it('throws on non-integer or negative total', () => {
    expect(() => equalSplit(10.5, ['a'])).toThrow()
    expect(() => equalSplit(-1, ['a'])).toThrow()
    expect(() => equalSplit(NaN, ['a'])).toThrow()
  })

  it('throws on duplicate member ids', () => {
    expect(() => equalSplit(10, ['a', 'a'])).toThrow()
  })

  it('always sums exactly to total (random)', () => {
    for (let i = 0; i < 500; i++) {
      const n = 1 + Math.floor(Math.random() * 9)
      const total = Math.floor(Math.random() * 1_000_000)
      const ids = Array.from({ length: n }, (_, k) => `m${k}`)
      const shares = equalSplit(total, ids)
      expect(sum(shares)).toBe(total)
      const amounts = shares.map((s) => s.amount)
      expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThanOrEqual(1)
    }
  })
})

describe('validateExact', () => {
  it('reports the shortfall', () => {
    expect(
      validateExact(1000, [
        { memberId: 'a', amount: 600 },
        { memberId: 'b', amount: 399 },
      ]),
    ).toEqual({ ok: false, diff: 1 })
  })

  it('reports a negative diff when shares exceed total', () => {
    expect(validateExact(100, [{ memberId: 'a', amount: 150 }])).toEqual({ ok: false, diff: -50 })
  })

  it('accepts shares that sum to total', () => {
    expect(
      validateExact(1000, [
        { memberId: 'a', amount: 600 },
        { memberId: 'b', amount: 400 },
      ]),
    ).toEqual({ ok: true })
  })

  it('rejects negative or non-integer shares even if sum matches', () => {
    expect(validateExact(100, [{ memberId: 'a', amount: 150 }, { memberId: 'b', amount: -50 }]).ok).toBe(false)
    expect(validateExact(100, [{ memberId: 'a', amount: 50.5 }, { memberId: 'b', amount: 49.5 }]).ok).toBe(false)
  })
})
