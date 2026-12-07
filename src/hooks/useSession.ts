'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { repo } from '@/lib/data'

export function useSession() {
  const client = useQueryClient()
  const { data } = useQuery({ queryKey: ['session'], queryFn: () => repo.currentUserId() })
  return {
    userId: data ?? null,
    async ensureAnon() {
      const id = await repo.ensureUser()
      client.setQueryData(['session'], id)
      return id
    },
  }
}
