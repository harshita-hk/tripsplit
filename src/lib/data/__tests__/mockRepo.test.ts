import { describe, expect, it } from 'vitest'
import { netBalances } from '@/lib/money/balances'
import { settle } from '@/lib/money/settlement'
import { createMockRepo } from '../mockRepo'
import type { ExpenseInput } from '../types'

const input = (over: Partial<ExpenseInput> = {}): ExpenseInput => ({
  id: null,
  version: null,
  title: 'Chai',
  amount: 100,
  category: 'food',
  spentOn: '2026-12-02',
  paidBy: 'm-aman',
  splitType: 'equal',
  isFixed: false,
  shares: ['m-aman', 'm-riya', 'm-karan'].map((memberId) => ({ memberId, amount: 0 })),
  ...over,
})

describe('mockRepo', () => {
  it('seeds the Rajasthan trip with the expected balances', async () => {
    const repo = createMockRepo(undefined)
    const members = await repo.listMembers('demo')
    const net = netBalances(members, await repo.listExpenses('demo'))
    expect(Object.fromEntries(net)).toEqual({
      'm-aman': 490000,
      'm-riya': -170000,
      'm-karan': -290000,
      'm-neha': -30000,
    })
    expect(settle(net)).toHaveLength(3)
  })

  it('splits equally and rejects a stale version', async () => {
    const repo = createMockRepo(undefined)
    const id = await repo.saveExpense('demo', input())
    const saved = (await repo.listExpenses('demo')).find((e) => e.id === id)!
    expect(saved.shares.map((s) => s.amount).sort()).toEqual([33, 33, 34])
    await repo.saveExpense('demo', input({ id, version: 1, title: 'Tea' }))
    await expect(repo.saveExpense('demo', input({ id, version: 1 }))).rejects.toMatchObject({
      code: 'conflict',
    })
  })

  it('rejects exact shares that do not add up, and edits on a closed trip', async () => {
    const repo = createMockRepo(undefined)
    await expect(
      repo.saveExpense('demo', input({ splitType: 'exact' })),
    ).rejects.toMatchObject({ code: 'sum_mismatch' })
    await repo.closeTrip('demo')
    await expect(repo.saveExpense('demo', input())).rejects.toMatchObject({ code: 'trip_closed' })
  })

  it('creates a trip with two stops and keeps join idempotent', async () => {
    const repo = createMockRepo(undefined)
    const id = await repo.createTrip({
      name: 'Goa',
      origin: 'Pune',
      destination: 'Goa',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      currency: 'INR',
      displayName: 'Aman',
    })
    expect((await repo.listStops(id)).map((s) => s.name)).toEqual(['Pune', 'Goa'])
    const { joinCode } = (await repo.getTrip(id))!
    expect(await repo.joinTrip(joinCode.toLowerCase(), 'Aman')).toBe(id)
    expect(await repo.listMembers(id)).toHaveLength(1)
  })

  it('records payments, which settle the balance even on a closed trip', async () => {
    const repo = createMockRepo(undefined)
    await repo.closeTrip('demo')
    await repo.recordPayment('demo', { from: 'm-karan', to: 'm-aman', amount: 290000 })
    const net = netBalances(
      await repo.listMembers('demo'),
      await repo.listExpenses('demo'),
      await repo.listPayments('demo'),
    )
    expect(net.get('m-karan')).toBe(0)
    expect(settle(net)).toHaveLength(2)
    expect((await repo.listActivity('demo'))[0].kind).toBe('payment_recorded')
  })

  it('remembers who marked a payment, and undoing it restores the balance', async () => {
    const repo = createMockRepo(undefined)
    await repo.recordPayment('demo', { from: 'm-karan', to: 'm-aman', amount: 290000 })
    const [payment] = await repo.listPayments('demo')
    expect(payment.recordedBy).toBe('m-aman')
    await repo.undoPayment(payment.id)
    expect(await repo.listPayments('demo')).toEqual([])
    const net = netBalances(await repo.listMembers('demo'), await repo.listExpenses('demo'), [])
    expect(settle(net)).toHaveLength(3)
    expect((await repo.listActivity('demo'))[0].kind).toBe('payment_undone')
    await expect(repo.undoPayment(payment.id)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('keeps a stop\'s ideas until it is renamed, even on a closed trip', async () => {
    const repo = createMockRepo(undefined)
    const ideas = { places: ['Amber Fort'], food: ['Ghewar'], travelTip: 'Go early.' }
    const [, stop] = await repo.listStops('demo')
    await repo.closeTrip('demo')
    await repo.saveStopSuggestions(stop.id, ideas)
    expect((await repo.listStops('demo'))[1]).toMatchObject({ suggestions: ideas, version: stop.version })
    await repo.reopenTrip('demo')
    await repo.upsertStop('demo', { ...(await repo.listStops('demo'))[1], name: 'Agra' })
    expect((await repo.listStops('demo'))[1].suggestions).toBeNull()
  })

  it('sets and clears the caller\'s UPI ID', async () => {
    const repo = createMockRepo(undefined)
    await repo.setMyUpi('demo', 'aman@okbank')
    expect((await repo.listMembers('demo'))[0].upiVpa).toBe('aman@okbank')
    await expect(repo.setMyUpi('demo', 'nope')).rejects.toMatchObject({ code: 'invalid' })
    await repo.setMyUpi('demo', null)
    expect((await repo.listMembers('demo'))[0].upiVpa).toBeNull()
  })

  it('stops the last admin from stepping down', async () => {
    const repo = createMockRepo(undefined)
    await expect(repo.setMemberRole('m-aman', 'member')).rejects.toMatchObject({ code: 'invalid' })
  })

  it('lists my trips: the demo with its balance, then a new trip, open first', async () => {
    const repo = createMockRepo(undefined)
    const [demo] = await repo.listMyTrips()
    expect(demo).toMatchObject({ id: 'demo', myBalanceMinor: 490000, memberCount: 4, isDemo: true, status: 'open' })
    const id = await repo.createTrip({
      name: 'Goa',
      origin: 'Pune',
      destination: 'Goa',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      currency: 'INR',
      displayName: 'Me',
    })
    const trips = await repo.listMyTrips()
    expect(trips.map((t) => t.id).sort()).toEqual(['demo', id].sort())
    expect(trips.find((t) => t.id === id)).toMatchObject({ myBalanceMinor: 0, memberCount: 1, isDemo: false })
    await repo.closeTrip(id)
    expect((await repo.listMyTrips()).at(-1)!.id).toBe(id) // closed trips sort last
  })
})
