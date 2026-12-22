import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/apiError'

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
  refresh: () => Promise<boolean>
  refreshUser: () => Promise<void>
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
        try {
          const res = await fetch(
            `${import.meta.env.VITE_API_URL ?? '/api'}/auth/refresh`,
            {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
            }
          )
          if (!res.ok) return false
          const data = (await res.json()) as { accessToken?: string }
          if (!data.accessToken) return false
          set({ token: data.accessToken })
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
            phone?: string | null
          }>('/auth/me')
          set({ user: mapBackendUser(data) })
        } catch {
          // silently fail — token might be expired
        }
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
    { name: 'neighborly-auth' }
  )
)
