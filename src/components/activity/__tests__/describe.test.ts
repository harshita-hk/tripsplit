import { describe, expect, it } from 'vitest'
import { describeActivity, relativeTime } from '../describe'

const nameOf = (id: string) => ({ k: 'Karan', a: 'Aman' })[id] ?? 'someone'
const say = (kind: string, payload: Record<string, unknown> = {}) =>
  describeActivity({ kind, actor: 'a', payload, at: '' }, nameOf, 'INR')

describe('describeActivity', () => {
  it('names expenses, stops, members and payments', () => {
    expect(say('expense_added', { title: 'Dinner', amount_minor: 240000 })).toBe('added Dinner · ₹2,400')
    expect(say('stop_deleted', { name: 'Ajmer' })).toBe('removed the stop Ajmer')
    expect(say('member_left', { member: 'k' })).toBe('marked Karan as left')
    expect(say('payment_recorded', { from: 'k', to: 'a', amount_minor: 100 })).toBe(
      'recorded Karan paying Aman · ₹1',
    )
  })
  it('copes with unknown kinds', () => {
    expect(say('something_new')).toBe('made a change')
  })
})

describe('relativeTime', () => {
  const now = Date.parse('2026-12-07T12:00:00Z')
  it('describes how long ago', () => {
    expect(relativeTime('2026-12-07T11:59:30Z', now)).toBe('just now')
    expect(relativeTime('2026-12-07T11:55:00Z', now)).toBe('5 minutes ago')
    expect(relativeTime('2026-12-06T11:00:00Z', now)).toBe('yesterday')
    expect(relativeTime('nonsense', now)).toBe('')
  })
})
