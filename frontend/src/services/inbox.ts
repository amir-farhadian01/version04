import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'

export interface InboxItem { id: string; userName: string | null; service: string; lastMessage: string; time: string; unread: number }

/** The order chats of this person: as the customer, or for the business whose id is given. */
export function useInbox(workspaceId?: string) {
  const { token, user } = useAuthStore()
  return useQuery({
    queryKey: ['inbox', user?.id, workspaceId ?? null],
    enabled: Boolean(token && user),
    refetchInterval: 30_000,
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data } = await api.get<{ items: InboxItem[] }>('/chat/inbox', { params: workspaceId ? { workspaceId } : undefined })
      return Array.isArray(data?.items) ? data.items : []
    },
  })
}
