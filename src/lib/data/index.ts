import { createMockRepo } from './mockRepo'
import type { TripRepo } from './repo'
import { createSupabaseRepo } from './supabaseRepo'

/** Supabase when configured (NEXT_PUBLIC_SUPABASE_URL set), otherwise the in-browser mock. */
export const repo: TripRepo = process.env.NEXT_PUBLIC_SUPABASE_URL ? createSupabaseRepo() : createMockRepo()

export { RepoError } from './repo'
export type { TripRepo } from './repo'
export { DEMO_TRIP_ID } from './seed'
export * from './types'
