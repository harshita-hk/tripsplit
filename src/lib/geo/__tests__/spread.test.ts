import { describe, expect, it } from 'vitest'
import { spreadOffsets } from '../spread'

const shifted = (points: [number, number][], size = 26) =>
  spreadOffsets(points, size).map(([dx, dy], i) => [points[i][0] + dx, points[i][1] + dy])

const minGap = (points: number[][]) =>
  Math.min(...points.flatMap((a, i) => points.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))))

describe('spreadOffsets', () => {
  it('leaves pins that do not touch where they are', () => {
    expect(spreadOffsets([[0, 0], [100, 0], [0, 100]], 26)).toEqual([[0, 0], [0, 0], [0, 0]])
  })

  it('moves a later pin off an earlier one', () => {
    const points: [number, number][] = [[100, 100], [104, 102]]
    expect(spreadOffsets(points, 26)[0]).toEqual([0, 0])
    expect(minGap(shifted(points))).toBeGreaterThanOrEqual(24)
  })

  it('keeps a pile of identical points readable', () => {
    const points: [number, number][] = Array.from({ length: 6 }, () => [50, 50])
    expect(minGap(shifted(points))).toBeGreaterThanOrEqual(24)
  })
})
