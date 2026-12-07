import { describe, expect, it } from 'vitest'
import { parseRequest, parseSuggestions } from '../suggestions'

describe('parseRequest', () => {
  it('accepts a stop name and ignores bad extras', () => {
    expect(parseRequest({ stopName: '  Jaipur\n ', days: -1, arriveAt: 'soon' })).toEqual({
      stopName: 'Jaipur',
      arriveAt: undefined,
      days: undefined,
    })
  })
  it('rejects missing or oversized names', () => {
    expect(parseRequest(null)).toBeNull()
    expect(parseRequest({ stopName: 'x'.repeat(81) })).toBeNull()
  })
})

describe('parseSuggestions', () => {
  it('keeps strings and drops anything quoting a price', () => {
    const text = JSON.stringify({
      places: ['Amber Fort', 'Entry ₹500', 7],
      food: ['Dal baati', 'Thali for Rs 200'],
      travelTip: 'Autos are common.',
    })
    expect(parseSuggestions(text)).toEqual({
      places: ['Amber Fort'],
      food: ['Dal baati'],
      travelTip: 'Autos are common.',
    })
  })
  it('returns null for junk', () => {
    expect(parseSuggestions('not json')).toBeNull()
    expect(parseSuggestions('null')).toBeNull()
  })
})
