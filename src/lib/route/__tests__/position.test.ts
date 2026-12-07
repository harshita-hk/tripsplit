import { describe, expect, it } from 'vitest'
import { needsRenormalise, positionBetween } from '../position'

describe('positionBetween', () => {
  it('is the midpoint between two positions', () => {
    expect(positionBetween(1, 2)).toBe(1.5)
  })
  it('handles open ends', () => {
    expect(positionBetween(null, null)).toBe(1)
    expect(positionBetween(null, 5)).toBeLessThan(5)
    expect(positionBetween(5, null)).toBeGreaterThan(5)
  })
})

describe('needsRenormalise', () => {
  it('flags gaps under 1e-6', () => {
    expect(needsRenormalise(1, 1 + 1e-7)).toBe(true)
    expect(needsRenormalise(1, 1.5)).toBe(false)
  })
})

describe('positionBetween after 60 inserts', () => {
  it('stays strictly ordered when always inserting in the same gap', () => {
    let positions = [1, 2] // origin, destination
    let renormalisations = 0
    for (let i = 0; i < 60; i++) {
      const pos = positionBetween(positions[0], positions[1])
      positions = [positions[0], pos, ...positions.slice(1)]
      if (needsRenormalise(positions[0], positions[1])) {
        positions = positions.map((_, k) => k + 1)
        renormalisations++
      }
      for (let k = 1; k < positions.length; k++) expect(positions[k]).toBeGreaterThan(positions[k - 1])
    }
    expect(positions).toHaveLength(62)
    expect(renormalisations).toBeGreaterThan(0)
  })
})
