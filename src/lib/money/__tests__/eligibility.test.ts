import { describe, expect, it } from 'vitest'
import { eligibleMembers, isActiveOn } from '../eligibility'
import type { Member } from '../types'

const m = (id: string, joinedAt: string, leftAt: string | null = null): Member => ({
  id,
  name: id,
  joinedAt,
  leftAt,
  role: 'member',
})

describe('isActiveOn', () => {
  it('is true on the join day and after, false before', () => {
    const x = m('x', '2026-12-04')
    expect(isActiveOn(x, '2026-12-03')).toBe(false)
    expect(isActiveOn(x, '2026-12-04')).toBe(true)
    expect(isActiveOn(x, '2026-12-09')).toBe(true)
  })

  it('is false on the leave day and after, true before', () => {
    const x = m('x', '2026-12-01', '2026-12-05')
    expect(isActiveOn(x, '2026-12-04')).toBe(true)
    expect(isActiveOn(x, '2026-12-05')).toBe(false)
    expect(isActiveOn(x, '2026-12-06')).toBe(false)
  })

  it('converts timestamps to the Asia/Kolkata calendar day', () => {
    // 2026-12-03T20:00Z is 2026-12-04 01:30 IST
    const x = m('x', '2026-12-03T20:00:00Z')
    expect(isActiveOn(x, '2026-12-03')).toBe(false)
    expect(isActiveOn(x, '2026-12-04')).toBe(true)
    // 2026-12-04T19:00Z is 2026-12-05 00:30 IST
    const y = m('y', '2026-12-01', '2026-12-04T19:00:00Z')
    expect(isActiveOn(y, '2026-12-04')).toBe(true)
    expect(isActiveOn(y, '2026-12-05')).toBe(false)
  })
})

describe('eligibleMembers', () => {
  const members = [
    m('early', '2026-12-01'),
    m('late', '2026-12-04'),
    m('leaver', '2026-12-01', '2026-12-05'),
  ]

  it('excludes late joiner before their join date', () => {
    const ids = eligibleMembers(members, '2026-12-02', false).map((x) => x.id)
    expect(ids).toEqual(['early', 'leaver'])
  })

  it('includes late joiner from their join date', () => {
    const ids = eligibleMembers(members, '2026-12-04', false).map((x) => x.id)
    expect(ids).toEqual(['early', 'late', 'leaver'])
  })

  it('excludes leaver on leave day, includes the day before', () => {
    expect(eligibleMembers(members, '2026-12-04', false).map((x) => x.id)).toContain('leaver')
    expect(eligibleMembers(members, '2026-12-05', false).map((x) => x.id)).not.toContain('leaver')
  })

  it('fixed cost entered later still excludes late joiner', () => {
    const ids = eligibleMembers(members, '2026-12-01', true).map((x) => x.id)
    expect(ids).toEqual(['early', 'leaver'])
  })

  it('fixed is only a label: same result as a non-fixed expense on any day', () => {
    for (const day of ['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-09']) {
      expect(eligibleMembers(members, day, true)).toEqual(eligibleMembers(members, day, false))
    }
  })
})
