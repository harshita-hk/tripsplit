import { createMockRepo } from './mockRepo'
import type { TripRepo } from './repo'

/** The one place to swap the in-browser mock for the Supabase implementation. */
export const repo: TripRepo = createMockRepo()

export { RepoError } from './repo'
export type { TripRepo } from './repo'
export { DEMO_TRIP_ID } from './seed'
export * from './types'
