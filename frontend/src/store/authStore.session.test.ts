import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../lib/api'
import { AUTH_STORAGE_KEY, useAuthStore } from './authStore'

const user = { id: 'u1', email: 'u@example.test', firstName: 'U', lastName: '', roles: ['customer'] }
const answer = (status: number, body: object = {}) => vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body })
/** What another tab leaves behind: the browser changes the storage without telling this store. */
const otherTab = (state: object) => localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ state, version: 0 }))
const tell = () => window.dispatchEvent(new StorageEvent('storage', { key: AUTH_STORAGE_KEY }))

beforeEach(() => useAuthStore.setState({ token: 'old', user, error: null, isLoading: false }))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); useAuthStore.setState({ token: null, user: null }) })

describe('renewing the session', () => {
  it('keeps the new token', async () => {
    vi.stubGlobal('fetch', answer(200, { accessToken: 'new' }))
    await expect(useAuthStore.getState().refresh()).resolves.toBe(true)
    expect(useAuthStore.getState().token).toBe('new')
  })

  it('has ended when the server refuses it', async () => {
    vi.stubGlobal('fetch', answer(401))
    await expect(useAuthStore.getState().refresh()).resolves.toBe(false)
  })

  it('goes on with the token that another tab got a moment earlier', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      otherTab({ token: 'from-other-tab', user })
      return { ok: false, status: 401 }
    }))
    await expect(useAuthStore.getState().refresh()).resolves.toBe(true)
    expect(useAuthStore.getState().token).toBe('from-other-tab')
  })

  it('asks the server once when several tabs need a new token together', async () => {
    let last: Promise<unknown> = Promise.resolve()
    vi.stubGlobal('navigator', { locks: { request: (_name: string, work: () => Promise<unknown>) => (last = last.then(work)) } })
    const fetch = answer(200, { accessToken: 'new' })
    vi.stubGlobal('fetch', fetch)
    // The other tab holds the lock and saves its token before it lets go.
    void navigator.locks.request('neighborly-session', async () => { otherTab({ token: 'from-other-tab', user }) })
    await expect(useAuthStore.getState().refresh()).resolves.toBe(true)
    expect(useAuthStore.getState().token).toBe('from-other-tab')
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([429, 500, 503])('does not sign the person out when the server answers %i', async (status) => {
    vi.stubGlobal('fetch', answer(status))
    const logout = vi.spyOn(useAuthStore.getState(), 'logout')
    const adapter = vi.fn().mockRejectedValue({ response: { status: 401 }, config: { url: '/orders/me', headers: {} } })
    await expect(api.get('/orders/me', { adapter })).rejects.toMatchObject({ response: { status: 401 } })
    expect(logout).not.toHaveBeenCalled()
    expect(useAuthStore.getState().token).toBe('old')
  })
})

describe('several tabs', () => {
  it('signs out here when another tab signed out', () => {
    otherTab({ token: null, user: null })
    tell()
    expect(useAuthStore.getState()).toMatchObject({ token: null, user: null })
  })

  it('takes over the renewed token', () => {
    otherTab({ token: 'renewed', user })
    tell()
    expect(useAuthStore.getState().token).toBe('renewed')
  })
})

it('goes on with the new session after changing the password', async () => {
  const put = vi.spyOn(api, 'put').mockResolvedValue({ data: { accessToken: 'after-change' } })
  await useAuthStore.getState().changePassword('old-pass', 'new-pass-1')
  expect(put).toHaveBeenCalledWith('/auth/me/password', { currentPassword: 'old-pass', newPassword: 'new-pass-1' })
  expect(useAuthStore.getState()).toMatchObject({ token: 'after-change', user })
})
