import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'

export interface Workspace { id: string; name: string; role: string; isOwner: boolean }

const LAST_KEY = 'nh-last-business'

export const rememberBusiness = (id: string) => localStorage.setItem(LAST_KEY, id)

/** The businesses this person works in. A client of a business does not work in it. */
export function useMyWorkspaces() {
  const { token, user } = useAuthStore()
  return useQuery({
    // A business made just now changes the account, so the list is read again.
    queryKey: ['shell-workspaces', user?.id, user?.companyId],
    enabled: Boolean(token && user),
    queryFn: async () => {
      const { data } = await api.get<Workspace[]>('/workspaces/me')
      return Array.isArray(data) ? data.filter(({ role }) => role !== 'client') : []
    },
  })
}

/** The one opened last, or else the account's own, or else the first. */
export function businessToOpen(list: Workspace[], companyId?: string | null): Workspace | undefined {
  const find = (id?: string | null) => list.find((workspace) => workspace.id === id)
  return find(localStorage.getItem(LAST_KEY)) ?? find(companyId) ?? list[0]
}
