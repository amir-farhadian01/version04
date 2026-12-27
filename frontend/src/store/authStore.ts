import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/apiError'

export const AUTH_STORAGE_KEY = 'neighborly-auth'

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  displayName?: string | null
  username?: string | null
  roles: string[]
  avatarUrl?: string | null
  phone?: string | null
  companyId?: string | null
  /** False for an account that only signs in with Google or Apple; missing until the server has told. */
  hasPassword?: boolean
}

interface LoginPayload {
  email: string
  password: string
}

interface RegisterPayload {
  email: string
  password: string
  firstName: string
  lastName: string
  phone: string
  username?: string
}

type SocialPayload =
  | { idToken?: string; accessToken?: string }
  | { identityToken: string; fullName?: { givenName?: string; familyName?: string } }

interface AuthState {
  token: string | null
  refreshToken: string | null
  user: User | null
  isLoading: boolean
  error: string | null
  setAuth: (token: string, refreshToken: string, user: User) => void
  login: (payload: LoginPayload) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  socialLogin: (provider: 'google' | 'apple', payload: SocialPayload) => Promise<{ needsOnboarding: boolean }>
  /** True: there is a new token. False: the session has ended. Rejects when the server could not tell. */
  refresh: () => Promise<boolean>
  refreshUser: () => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => void
  clearError: () => void
}

/** Map backend user shape (displayName, role string) to our User interface (firstName, lastName, roles array) */
function mapBackendUser(backendUser: {
  id: string
  email: string
  displayName?: string | null
  firstName?: string | null
  lastName?: string | null
  username?: string | null
  role?: string
  roles?: string[]
  avatarUrl?: string | null
  phone?: string | null
  companyId?: string | null
  hasPassword?: boolean
}): User {
  // Split displayName into firstName/lastName if firstName/lastName not provided
  const firstName = backendUser.firstName || backendUser.displayName?.split(' ')[0] || ''
  const lastName = backendUser.lastName || backendUser.displayName?.split(' ').slice(1).join(' ') || ''
  const roles = backendUser.roles ?? (backendUser.role ? [backendUser.role] : ['CUSTOMER'])

  return {
    id: backendUser.id,
    email: backendUser.email,
    firstName,
    lastName,
    displayName: backendUser.displayName,
    username: (backendUser as Record<string, unknown>).username as string ?? null,
    roles,
    avatarUrl: backendUser.avatarUrl ?? null,
    phone: backendUser.phone ?? null,
    companyId: backendUser.companyId ?? null,
    hasPassword: backendUser.hasPassword,
  }
}

/** The server takes each refresh cookie once, so tabs that need a new token wait for each other. */
async function oneTabAtATime(work: () => Promise<boolean>): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.locks) return work()
  return await navigator.locks.request('neighborly-session', work)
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
              username?: string | null
              role: string
              companyId?: string | null
              avatarUrl?: string | null
            }
          }>('/auth/login', { login: payload.email, password: payload.password })

          const user = mapBackendUser(data.user)
          set({
            token: data.accessToken,
            // refreshToken comes from httpOnly cookie — we keep existing or null
            user,
            isLoading: false,
          })
        } catch (err: unknown) {
          const message = apiErrorMessage(err, 'Login failed')
          set({ isLoading: false, error: message })
          throw err
        }
      },

      register: async (payload: RegisterPayload) => {
        set({ isLoading: true, error: null })
        try {
          // Backend expects displayName (combined from firstName + lastName)
          const { data } = await api.post<{
            accessToken: string
            user: {
              id: string
              email: string
              displayName: string
              username?: string | null
              role: string
              companyId?: string | null
              avatarUrl?: string | null
            }
          }>('/auth/register', {
            email: payload.email,
            password: payload.password,
            displayName: `${payload.firstName} ${payload.lastName}`.trim(),
            firstName: payload.firstName,
            lastName: payload.lastName,
            phone: payload.phone || undefined,
            username: payload.username || undefined,
          })

          const user = mapBackendUser(data.user)
          set({
            token: data.accessToken,
            user,
            isLoading: false,
          })
        } catch (err: unknown) {
          const message = apiErrorMessage(err, 'Registration failed')
          set({ isLoading: false, error: message })
          throw err
        }
      },

      socialLogin: async (provider, payload) => {
        set({ isLoading: true, error: null })
        try {
          const { data } = await api.post<{
            accessToken: string
            needsOnboarding?: boolean
            user: Parameters<typeof mapBackendUser>[0]
          }>(`/auth/${provider}`, payload)
          set({ token: data.accessToken, user: mapBackendUser(data.user), isLoading: false })
          return { needsOnboarding: !!data.needsOnboarding }
        } catch (err: unknown) {
          set({ isLoading: false, error: apiErrorMessage(err, 'Sign-in failed') })
          throw err
        }
      },

      refresh: async () => {
        // The refresh token lives in an httpOnly cookie set by the backend;
        // the store never holds it. The cookie must travel with the request
        // (credentials: 'include') and the response only carries a new
        // accessToken.
        const before = get().token
        /** The token another tab saved, if it renewed the shared cookie first. */
        const fromOtherTab = async () => {
          await useAuthStore.persist.rehydrate()
          const now = get().token
          return now !== before ? now : null
        }
        return oneTabAtATime(async () => {
          if (await fromOtherTab()) return true
          if (before && !get().token) return false // Signed out in another tab.
          const res = await fetch(
            `${import.meta.env.VITE_API_URL ?? '/api'}/auth/refresh`,
            {
              method: 'POST',
              credentials: 'include',
              // Other tabs wait for this answer.
              signal: AbortSignal.timeout(15_000),
              headers: { 'Content-Type': 'application/json' },
            }
          )
          if (res.status === 401 || res.status === 403) {
            // Without the lock (old browsers) another tab may have been faster.
            return (await fromOtherTab()) !== null
          }
          // Too many requests or a server that is down says nothing about the session.
          if (!res.ok) throw new Error(`Session refresh failed (${res.status})`)
          const data = (await res.json()) as { accessToken?: string }
          if (!data.accessToken) return false
          set({ token: data.accessToken })
          return true
        })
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
            phone?: string | null
          }>('/auth/me')
          set({ user: mapBackendUser(data) })
        } catch {
          // silently fail — token might be expired
        }
      },

      changePassword: async (currentPassword, newPassword) => {
        const { data } = await api.put<{ accessToken: string }>('/auth/me/password', { currentPassword, newPassword })
        // Every older session ended, the one of this device too: go on with the new one.
        set({ token: data.accessToken })
      },

      logout: () => {
        // AUTH-SESSION-001: capture the access token BEFORE clearing local
        // state. The axios request interceptor reads the store at send time,
        // so a post-clear logout POST would leave without an Authorization
        // header and the backend could neither blacklist the token nor clear
        // the refresh cookie. The token is sent explicitly instead; a null
        // token is a safe signed-out state and must never forge
        // "Bearer null/undefined".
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
          // best-effort server-side logout
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: ({ token, refreshToken, user }) => ({ token, refreshToken, user }),
    }
  )
)

// Tabs share one browser session, so signing in or out in one tab counts for all of them.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== AUTH_STORAGE_KEY) return
    const before = useAuthStore.getState().user?.id
    void useAuthStore.persist.rehydrate()
    const now = useAuthStore.getState().user?.id
    // Somebody else signed in: nothing of the first person may stay on this page.
    if (before && now && before !== now) window.location.reload()
  })
}
