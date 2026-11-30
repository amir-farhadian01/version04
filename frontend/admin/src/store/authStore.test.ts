import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'

// Node environment (admin/vitest.config.ts): provide a minimal localStorage so
// the zustand persist middleware and the admin request interceptor behave
// exactly as they do in a browser.
const localStorageStub = vi.hoisted(() => {
  const map = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
      setItem: (key: string, value: string) => void map.set(key, String(value)),
      removeItem: (key: string) => void map.delete(key),
      clear: () => void map.clear(),
      key: (index: number) => Array.from(map.keys())[index] ?? null,
      get length() {
        return map.size
      },
    },
    configurable: true,
    writable: true,
  })
  return map
})

import api from '../lib/api'
import { useAuthStore } from './authStore'

// AUTH-SESSION-001 regression: the admin best-effort POST /auth/logout must
// carry the captured Bearer token even though the store (and its persisted
// localStorage copy, which the request interceptor reads) is cleared before
// the request leaves. Assertions read the REAL outbound axios config through
// a stubbed adapter — never just `post` call arguments.

type CapturedConfig = { url?: string; method?: string; headers?: unknown }

function getAuthHeader(config: CapturedConfig): string | undefined {
  const headers = config.headers as
    | { get?: (name: string) => unknown; Authorization?: unknown; authorization?: unknown }
    | undefined
  if (!headers) return undefined
  if (typeof headers.get === 'function') {
    return headers.get('Authorization') as string | undefined
  }
  return (headers.Authorization ?? headers.authorization) as string | undefined
}

const adminUser = {
  id: 'a1',
  email: 'admin@example.com',
  firstName: 'Admin',
  lastName: 'User',
  roles: ['ADMIN'],
}

describe('admin authStore.logout transport (AUTH-SESSION-001)', () => {
  let adapter: Mock

  beforeEach(() => {
    vi.clearAllMocks()
    localStorageStub.clear()
    adapter = vi.fn(async (config: CapturedConfig) => ({
      data: {},
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }))
    api.defaults.adapter = adapter as never
  })

  afterEach(() => {
    useAuthStore.setState({
      token: null,
      refreshToken: null,
      user: null,
      isLoading: false,
      error: null,
    })
  })

  it('sends the captured Bearer token on POST /auth/logout while clearing store and persisted state immediately', async () => {
    useAuthStore.setState({ token: 'stale-admin-token', refreshToken: null, user: adminUser })

    useAuthStore.getState().logout()

    // Local UI state clears synchronously — before the network settles.
    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()

    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    const sent = adapter.mock.calls[0][0] as CapturedConfig
    expect(sent.url).toBe('/auth/logout')
    expect(sent.method).toBe('post')
    // Explicit header survives the local clear and the persisted-state clear
    // (the admin request interceptor reads localStorage, which is now null).
    expect(getAuthHeader(sent)).toBe('Bearer stale-admin-token')
    const persisted = JSON.parse(localStorageStub.get('neighborly-admin-auth') ?? '{}') as {
      state?: { token?: string | null }
    }
    expect(persisted?.state?.token).toBeNull()
  })

  it('clears local state immediately even when the logout request fails, and still sends the header', async () => {
    useAuthStore.setState({ token: 'doomed-admin-token', user: adminUser })
    adapter.mockRejectedValueOnce(new Error('network down'))

    useAuthStore.getState().logout()

    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()

    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    const sent = adapter.mock.calls[0][0] as CapturedConfig
    expect(getAuthHeader(sent)).toBe('Bearer doomed-admin-token')
    // Best-effort: the rejected POST is swallowed — no unhandled rejection.
    await Promise.resolve()
    await Promise.resolve()
  })

  it('does not forge an Authorization header when already signed out (null token)', async () => {
    useAuthStore.setState({ token: null, refreshToken: null, user: null })

    useAuthStore.getState().logout()

    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    const sent = adapter.mock.calls[0][0] as CapturedConfig
    expect(sent.url).toBe('/auth/logout')
    expect(getAuthHeader(sent)).toBeUndefined()
  })
})
