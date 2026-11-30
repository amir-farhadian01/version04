import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import api from '../lib/api'
import { useAuthStore } from './authStore'

// AUTH-SESSION-001 regression: the best-effort POST /auth/logout must carry
// the caller's captured Bearer token even though the store clears local state
// before the request leaves. Assertions read the REAL outbound axios config
// (after the request interceptor ran) through a stubbed adapter — never just
// `post` call arguments.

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

const user = {
  id: 'u1',
  email: 'owner@example.com',
  firstName: 'Owner',
  lastName: 'User',
  roles: ['ADMIN'],
}

describe('authStore.logout transport (AUTH-SESSION-001)', () => {
  let adapter: Mock

  beforeEach(() => {
    vi.clearAllMocks()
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

  it('sends the captured Bearer token on POST /auth/logout while clearing local state immediately', async () => {
    useAuthStore.setState({ token: 'stale-access-token', refreshToken: null, user })

    useAuthStore.getState().logout()

    // Local UI state clears synchronously — before the network settles.
    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()

    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    const sent = adapter.mock.calls[0][0] as CapturedConfig
    expect(sent.url).toBe('/auth/logout')
    expect(sent.method).toBe('post')
    // The explicit header must survive the local clear (interceptor saw null).
    expect(getAuthHeader(sent)).toBe('Bearer stale-access-token')
  })

  it('clears local state immediately even when the logout request fails, and still sends the header', async () => {
    useAuthStore.setState({ token: 'doomed-token', user })
    adapter.mockRejectedValueOnce(new Error('network down'))

    useAuthStore.getState().logout()

    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()

    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    const sent = adapter.mock.calls[0][0] as CapturedConfig
    expect(getAuthHeader(sent)).toBe('Bearer doomed-token')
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
