/** Turning a suggestion into part of the route: a new stop, or a line in a stop's notes. */
import type { Stop, StopInput } from '@/lib/data/types'
import { positionBetween } from './position'

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const origin = (stopName: string) => `Suggested idea in ${stopName}`

/** The stop to insert right after `stops[index]`; the next stop keeps its own travel mode. */
export function stopFromIdea(stops: Stop[], index: number, place: string): StopInput {
  const from = stops[index]
  return {
    id: null,
    version: null,
    name: place,
    position: positionBetween(from.position, stops[index + 1]?.position ?? null),
    notes: origin(from.name),
    modeFromPrev: 'car',
    arriveAt: null,
    departAt: null,
  }
}

/**
 * Is the place the next stop? Ideas added from the same stop count too, because each
 * new one is inserted in front of the earlier ones.
 */
export function isAddedAfter(stops: Stop[], index: number, place: string): boolean {
  const mark = origin(stops[index]?.name ?? '')
  for (let i = index + 1; i < stops.length; i++) {
    const isIdea = stops[i].notes.split('\n')[0] === mark
    if (same(stops[i].name, place) && (isIdea || i === index + 1)) return true
    if (!isIdea) return false
  }
  return false
}

export const hasNoteLine = (notes: string, line: string) => notes.split('\n').some((l) => same(l, line))

export const appendNote = (notes: string, line: string) =>
  hasNoteLine(notes, line) ? notes : [notes.trimEnd(), line].filter(Boolean).join('\n')

export const tryLine = (dish: string) => `Try: ${dish}`
