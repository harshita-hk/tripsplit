import { describe, expect, it } from 'vitest'
import { settleView } from '../view'

const due = (from: string, to: string) => ({ from, to, amount: 100 })
const done = (from: string, to: string) => ({ id: `${from}-${to}`, from, to, amount: 100, paidAt: '2026-12-08' })

describe('settleView', () => {
  it('puts payments the viewer sends or receives first, and counts progress', () => {
    const view = settleView([due('me', 'a'), due('b', 'c')], [done('d', 'me'), done('a', 'b')], 'me')
    expect(view.mine.due).toEqual([due('me', 'a')])
    expect(view.mine.done).toEqual([done('d', 'me')])
    expect(view.others.due).toEqual([due('b', 'c')])
    expect(view.others.done).toEqual([done('a', 'b')])
    expect([view.settled, view.total]).toEqual([2, 4])
  })

  it('has nothing to settle without balances', () => {
    expect(settleView([], [], 'me')).toMatchObject({ settled: 0, total: 0 })
  })
})
