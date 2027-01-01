import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api, { getApiError } from '../lib/api'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  displayName?: string | null
  roles: string[]
  avatarUrl?: string | null
}

export interface AdminUser {
  id: string
  email: string
  firstName: string
  lastName: string
  displayName?: string | null
  roles: string[]
  avatarUrl?: string | null
}

interface LoginPayload {
  email: string
  password: string
}

interface AuthState {
  token: string | null
  refreshToken: string | null
  user: AdminUser | null
  isLoading: boolean
  error: string | null
  setAuth: (token: string, refreshToken: string, user: AdminUser) => void
  login: (payload: LoginPayload) => Promise<void>
  refresh: () => Promise<boolean>
  refreshUser: () => Promise<void>
  logout: () => void
  clearError: () => void
}

/** The roles that the admin panel is for. The server checks this again on every request. */
const ADMIN_ROLES = ['owner', 'platform_admin', 'support', 'finance']

export function mayUseAdminPanel(user: { roles: string[] } | null): boolean {
  return !!user?.roles?.some((role) => ADMIN_ROLES.includes(role))
}

function mapBackendUser(backendUser: {
  id: string
  email: string
  displayName?: string | null
  firstName?: string | null
  lastName?: string | null
  role?: string
  roles?: string[]
  avatarUrl?: string | null
}): AdminUser {
  const firstName = backendUser.firstName || backendUser.displayName?.split(' ')[0] || ''
  const lastName = backendUser.lastName || backendUser.displayName?.split(' ').slice(1).join(' ') || ''
  const roles = backendUser.roles ?? (backendUser.role ? [backendUser.role] : ['CUSTOMER'])

  return {
    id: backendUser.id,
    email: backendUser.email,
    firstName,
    lastName,
    displayName: backendUser.displayName,
    roles,
    avatarUrl: backendUser.avatarUrl ?? null,
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      user: null,
      isLoading: false,
      error: null,

      setAuth: (token, refreshToken, user) => set({ token, refreshToken, user, error: null }),

      login: async (payload: LoginPayload) => {
        set({ isLoading: true, error: null })
        try {
          const { data } = await api.post<{
            accessToken: string
            user: {
              id: string
              email: string
              displayName: string
              role: string
            }
          }>('/auth/login', { login: payload.email, password: payload.password })

          const user = mapBackendUser(data.user)
          if (!mayUseAdminPanel(user)) {
            // The sign-in made a session: end it again.
            await api.post('/auth/logout', undefined, { headers: { Authorization: `Bearer ${data.accessToken}` } }).catch(() => {})
            set({ isLoading: false, error: 'This account cannot use the admin panel.' })
            throw new Error('not an admin account')
          }
          set({
            token: data.accessToken,
            user,
            isLoading: false,
          })
        } catch (err: unknown) {
          set({ isLoading: false, error: get().error ?? getApiError(err, 'Login failed') })
          throw err
        }
      },

      refresh: async () => {
        const { refreshToken } = get()
        if (!refreshToken) return false
        try {
          const res = await fetch(
            `${import.meta.env.VITE_API_URL ?? '/api'}/auth/refresh`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refreshToken }),
            }
          )
          if (!res.ok) return false
          const data = (await res.json()) as { accessToken: string; refreshToken: string }
          set({ token: data.accessToken, refreshToken: data.refreshToken })
          return true
        } catch {
          return false
        }
      },

      refreshUser: async () => {
        try {
          const { data } = await api.get<{
            id: string
            email: string
            firstName: string | null
            lastName: string | null
            displayName: string | null
            role: string
            avatarUrl?: string | null
          }>('/auth/me')
          set({ user: mapBackendUser(data) })
        } catch {
          // silently fail
        }
      },

      logout: () => {
        // AUTH-SESSION-001: capture the access token BEFORE clearing local
        // state. Persisted state (localStorage `neighborly-admin-auth`) is
        // also cleared by the set below, and the admin request interceptor
        // reads that copy at send time — a post-clear logout POST would leave
        // without an Authorization header and the backend could neither
        // blacklist the token nor clear the refresh cookie. The token is sent
        // explicitly instead; a null token is a safe signed-out state and
        // must never forge "Bearer null/undefined".
        const token = get().token
        set({ token: null, refreshToken: null, user: null, error: null })
        try {
          api
            .post(
              '/auth/logout',
              undefined,
              token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
            )
            .catch(() => {})
        } catch {
          // best-effort
        }
      },

      clearError: () => set({ error: null }),
    }),
    { name: 'neighborly-admin-auth' }
  )
)
