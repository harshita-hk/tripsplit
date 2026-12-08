import { describe, expect, it } from 'vitest'
import type { Stop } from '@/lib/data/types'
import { appendNote, hasNoteLine, isAddedAfter, stopFromIdea } from '../ideas'

const stop = (name: string, position: number, notes = ''): Stop => ({
  id: name,
  name,
  position,
  notes,
  arriveAt: null,
  departAt: null,
  modeFromPrev: 'bus',
  version: 1,
})
const route = [stop('Delhi', 1), stop('Pushkar', 2), stop('Udaipur', 3)]

describe('stopFromIdea', () => {
  it('goes right after the stop, by car, with no times', () => {
    expect(stopFromIdea(route, 1, 'Brahma Temple')).toEqual({
      id: null,
      version: null,
      name: 'Brahma Temple',
      position: 2.5,
      notes: 'Suggested idea in Pushkar',
      modeFromPrev: 'car',
      arriveAt: null,
      departAt: null,
    })
  })

  it('goes after the last stop when there is no next one', () => {
    expect(stopFromIdea(route, 2, 'City Palace').position).toBe(4)
  })
})

describe('isAddedAfter', () => {
  it('finds the place right after the stop, ignoring case and spaces', () => {
    expect(isAddedAfter(route, 0, ' pushkar ')).toBe(true)
    expect(isAddedAfter(route, 0, 'Udaipur')).toBe(false)
    expect(isAddedAfter(route, 2, 'Delhi')).toBe(false)
  })

  it('still finds an idea after another idea was added in front of it', () => {
    const from = 'Suggested idea in Pushkar'
    const added = [route[0], route[1], stop('Varaha Temple', 2.25, from), stop('Brahma Temple', 2.5, from), route[2]]
    expect(isAddedAfter(added, 1, 'Brahma Temple')).toBe(true)
    expect(isAddedAfter(added, 1, 'Udaipur')).toBe(false)
  })
})

describe('appendNote', () => {
  it('adds a new line, once', () => {
    expect(appendNote('', 'Try: Malpua')).toBe('Try: Malpua')
    expect(appendNote('Lake ghats\n', 'Try: Malpua')).toBe('Lake ghats\nTry: Malpua')
    expect(appendNote('Lake ghats\nTry: Malpua', 'try: malpua ')).toBe('Lake ghats\nTry: Malpua')
  })

  it('matches whole lines only', () => {
    expect(hasNoteLine('Try: Lassi and more', 'Try: Lassi')).toBe(false)
    expect(hasNoteLine('x\r\nTry: Lassi\r\ny', 'Try: Lassi')).toBe(true)
  })
})
