import { describe, expect, it } from 'vitest'
import { settle } from '../settlement'

const apply = (balances: Map<string, number>, transfers: { from: string; to: string; amount: number }[]) => {
  const out = new Map(balances)
  for (const t of transfers) {
    out.set(t.from, (out.get(t.from) ?? 0) + t.amount)
    out.set(t.to, (out.get(t.to) ?? 0) - t.amount)
  }
  return out
}

describe('settle', () => {
  it('returns nothing when everyone is square', () => {
    expect(settle(new Map([['a', 0], ['b', 0]]))).toEqual([])
  })

  it('collapses a circular debt A→B→C→A of 100 each to no transfers', () => {
    // A owes B 100, B owes C 100, C owes A 100 => nets are all zero
    const net = new Map<string, number>([
      ['a', -100 + 100],
      ['b', 100 - 100],
      ['c', 100 - 100],
    ])
    expect(settle(net)).toEqual([])
  })

  it('settles a simple two-party debt', () => {
    expect(settle(new Map([['a', 100], ['b', -100]]))).toEqual([{ from: 'b', to: 'a', amount: 100 }])
  })

  it('matches largest creditor with largest debtor, ties by id', () => {
    const t = settle(new Map([['a', 50], ['b', 50], ['c', -60], ['d', -40]]))
    expect(t).toEqual([
      { from: 'c', to: 'a', amount: 50 },
      { from: 'd', to: 'b', amount: 40 },
      { from: 'c', to: 'b', amount: 10 },
    ])
  })

  it('includes a departed member with a nonzero balance', () => {
    // member list has no notion of "left": balances map contains them regardless
    const t = settle(new Map([['stayer', 300], ['gone', -300]]))
    expect(t).toEqual([{ from: 'gone', to: 'stayer', amount: 300 }])
  })

  it('throws if balances do not sum to zero', () => {
    expect(() => settle(new Map([['a', 100], ['b', -90]]))).toThrow()
  })

  it('is deterministic regardless of map insertion order', () => {
    const e: [string, number][] = [['a', 70], ['b', -30], ['c', -40]]
    expect(settle(new Map(e))).toEqual(settle(new Map([...e].reverse())))
  })

  it('does not mutate its input', () => {
    const m = new Map([['a', 10], ['b', -10]])
    settle(m)
    expect([...m.entries()]).toEqual([['a', 10], ['b', -10]])
  })

  it('200 random cases clear all balances with at most n−1 transfers', () => {
    let seed = 12345
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 200; i++) {
      const n = 2 + Math.floor(rnd() * 6)
      const ids = Array.from({ length: n }, (_, k) => `m${k}`)
      const vals = ids.map(() => Math.floor(rnd() * 200001) - 100000)
      vals[n - 1] -= vals.reduce((s, v) => s + v, 0) // force sum to zero
      const bal = new Map(ids.map((id, k) => [id, vals[k]]))
      const t = settle(bal)
      const nonzero = vals.filter((v) => v !== 0).length
      expect(t.length).toBeLessThanOrEqual(Math.max(0, nonzero - 1))
      expect(t.length).toBeLessThanOrEqual(n - 1)
      for (const x of t) {
        expect(x.amount).toBeGreaterThan(0)
        expect(Number.isInteger(x.amount)).toBe(true)
        expect(x.from).not.toBe(x.to)
      }
      for (const v of apply(bal, t).values()) expect(v).toBe(0)
    }
  })
})
