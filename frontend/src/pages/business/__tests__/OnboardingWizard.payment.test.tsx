import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import OnboardingWizard from '../OnboardingWizard.js'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('../../../lib/api', () => ({ default: api }))

// The backend answers with the shared envelope { data: { ...payload } }:
// - POST /workspace/:id/finance/stripe-connect -> { data: { stateToken, authorizeUrl } }
// - GET  /workspace/:id/finance/stripe-status  -> { data: { connected, accountId, ... } }
const AUTHORIZE_URL =
  'https://connect.stripe.com/oauth/authorize?response_type=code&client_id=ca_test&scope=read_write&state=state_token_must_not_render'
const STATE_TOKEN = 'state_token_must_not_render'

function statusBody(connected: boolean) {
  return {
    data: {
      data: {
        connected,
        accountId: connected ? 'acct_test' : null,
        chargesEnabled: connected,
        payoutsEnabled: connected,
      },
    },
  }
}

function mockStatus(handler: () => Promise<unknown>) {
  api.get.mockImplementation((url: string) => {
    if (url.includes('/panel/details')) return Promise.resolve({ data: { data: { hours: [] } } })
    if (url.includes('stripe-status')) return handler()
    if (url === '/service-catalog') {
      // ONBOARD-CATALOG-001: the package step loads real ServiceCatalog rows.
      return Promise.resolve({
        data: { items: [{ id: 'cat-1', name: 'Hair styling', category: 'Beauty' }] },
      })
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`))
  })
}

function mockConnect(handler: (url?: string) => Promise<unknown>) {
  api.post.mockImplementation((url: string) => {
    if (url === '/services') return Promise.resolve({ data: { id: 'svc-1' } })
    if (url.includes('/service-packages')) return Promise.resolve({ data: {} })
    if (url.includes('/finance/stripe-connect')) return handler(url)
    return Promise.reject(new Error(`Unexpected POST ${url}`))
  })
}

const openMock = vi.fn()

beforeEach(() => {
  api.get.mockReset()
  api.post.mockReset()
  api.put.mockReset()
  openMock.mockClear()
  openMock.mockReturnValue({ closed: false } as unknown as Window)
  vi.stubGlobal('open', openMock)
  api.put.mockResolvedValue({ data: {} })
  mockStatus(() => Promise.resolve(statusBody(false)))
  mockConnect(() =>
    Promise.resolve({ data: { data: { stateToken: STATE_TOKEN, authorizeUrl: AUTHORIZE_URL } } }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function wizardEl(workspaceId: string) {
  return (
    <MemoryRouter key={workspaceId} initialEntries={[`/business/${workspaceId}/onboarding`]}>
      <Routes>
        <Route path="/business/:workspaceId/onboarding" element={<OnboardingWizard />} />
        <Route path="/business/:workspaceId" element={<div>Workspace Home</div>} />
      </Routes>
    </MemoryRouter>
  )
}

function renderWizard(workspaceId = 'ws-1') {
  return render(wizardEl(workspaceId))
}

/** In-router navigation button: drives real react-router route-param changes. */
function NavTo({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(to)}>
      {label}
    </button>
  )
}

/**
 * Renders the wizard WITHOUT a keyed MemoryRouter: navigating between
 * workspaces via <NavTo /> updates only the :workspaceId route param, so the
 * SAME OnboardingWizard instance stays mounted (no unmount/remount) — exactly
 * what a real in-app workspace switch does.
 */
function renderSameInstanceWizard(workspaceId = 'ws-1') {
  return render(
    <MemoryRouter initialEntries={[`/business/${workspaceId}/onboarding`]}>
      <NavTo to="/business/ws-2/onboarding" label="Go to ws-2" />
      <Routes>
        <Route path="/business/:workspaceId/onboarding" element={<OnboardingWizard />} />
        <Route path="/business/:workspaceId" element={<div>Workspace Home</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

/** Walks Hours -> Service -> Package -> Staff(skip) on the already-rendered wizard. */
async function walkToPayment() {
  fireEvent.click(await screen.findByText('Next: Create Service →'))
  // saveHours is async — wait for the service step to render before filling.
  await screen.findByPlaceholderText('Price (CAD in cents, e.g. 5000 for $50)')
  const textboxes = screen.getAllByRole('textbox')
  for (const el of textboxes) {
    fireEvent.change(el, { target: { value: el.tagName === 'TEXTAREA' ? '' : 'Haircut' } })
  }
  fireEvent.change(screen.getByPlaceholderText('Price (CAD in cents, e.g. 5000 for $50)'), {
    target: { value: '5000' },
  })
  fireEvent.click(screen.getByText('Next: Create Package →'))
  await screen.findByText('Create Your First Package')
  // ONBOARD-CATALOG-001: explicitly select a real catalog item — the old
  // Service.id auto-preselect (POST /services response) is gone by design.
  await screen.findByRole('option', { name: 'Hair styling' })
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'cat-1' } })
  fireEvent.change(screen.getByPlaceholderText('Package name *'), { target: { value: 'Cut & Style' } })
  fireEvent.change(screen.getByPlaceholderText('Price (cents) *'), { target: { value: '3000' } })
  fireEvent.click(screen.getByText('Next: Invite Staff →'))
  await screen.findByText('Invite Staff Members')
  fireEvent.click(screen.getByText('Skip'))
  await screen.findByText('Payment Setup')
}

/** Renders the wizard at the given workspace and walks it to the payment step. */
async function reachPaymentStep(workspaceId = 'ws-1') {
  const utils = renderWizard(workspaceId)
  await walkToPayment()
  return utils
}

describe('OnboardingWizard payment truth', () => {
  it('marks Stripe connected only from the authoritative nested status payload', async () => {
    mockStatus(() => Promise.resolve(statusBody(true)))
    await reachPaymentStep()
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
  })

  it('opens the returned authorizeUrl and stays unconfirmed when the recheck says not connected', async () => {
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText('Connect Stripe')).toBeInTheDocument()
    expect(openMock).toHaveBeenCalledTimes(1)
    expect(openMock).toHaveBeenCalledWith(AUTHORIZE_URL, '_blank')
    expect(api.get).toHaveBeenCalledWith('/workspace/ws-1/finance/stripe-status')
    // A false recheck leaves the workspace explicitly unconfirmed — the pending
    // card persists so the user can finish setup later and refresh status.
    expect(screen.getByText(/waiting for stripe/i)).toBeInTheDocument()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
    expect(screen.queryByText(STATE_TOKEN)).not.toBeInTheDocument()
  })

  it('marks connected when the bounded recheck after setup confirms true', async () => {
    let statusCalls = 0
    mockStatus(() => {
      statusCalls += 1
      return Promise.resolve(statusBody(statusCalls > 1))
    })
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
    expect(openMock).toHaveBeenCalledWith(AUTHORIZE_URL, '_blank')
  })

  it('reports a recoverable error and never fakes success when no authorizeUrl is returned', async () => {
    mockConnect(() => Promise.resolve({ data: { data: { stateToken: STATE_TOKEN } } }))
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/did not return a setup link/i)).toBeInTheDocument()
    expect(openMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
  })

  it('shows the server error and stays unconnected when the connect call fails', async () => {
    mockConnect(() => Promise.reject({ response: { data: { error: 'Stripe unavailable' } } }))
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText('Stripe unavailable')).toBeInTheDocument()
    expect(openMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
  })
})

describe('OnboardingWizard pending, guards and skip', () => {
  it('shows a pending state after opening setup and only confirms on a fresh authoritative status', async () => {
    let resolveRecheck: (() => void) | null = null
    let statusCalls = 0
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls === 1) return Promise.resolve(statusBody(false))
      return new Promise((resolve) => {
        resolveRecheck = () => resolve(statusBody(true))
      })
    })
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
    act(() => {
      resolveRecheck?.()
    })
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
  })

  it('treats a failed status recheck as unknown and never as success', async () => {
    let statusCalls = 0
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls === 1) return Promise.resolve(statusBody(false))
      return Promise.reject(new Error('status check failed'))
    })
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText('Connect Stripe')).toBeInTheDocument()
    expect(openMock).toHaveBeenCalledTimes(1)
    // A failed check is reported as a status error and stays unconfirmed.
    expect(await screen.findByText(/couldn.t verify your stripe connection status/i)).toBeInTheDocument()
    expect(screen.getByText(/waiting for stripe/i)).toBeInTheDocument()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
  })

  it('an authoritative false from a manual status check clears a previously connected badge', async () => {
    let statusCalls = 0
    mockStatus(() => {
      statusCalls += 1
      return Promise.resolve(statusBody(statusCalls === 1)) // mount: true, manual check: false
    })
    await reachPaymentStep()
    expect(screen.getByText('Stripe Connected')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Check connection status'))
    // The authoritative false is APPLIED: the stale connected badge is cleared
    // (and no pending card appears — pending is only set by opening setup).
    await waitFor(() => expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument())
    expect(screen.getByText(/continue payment setup/i)).toBeInTheDocument()
    expect(screen.queryByText(/waiting for stripe/i)).not.toBeInTheDocument()
    expect(screen.getByText('Check connection status')).toBeEnabled()
  })

  it('a failed manual refresh on a connected workspace shows an accessible stale-status error and never infers disconnection', async () => {
    let statusCalls = 0
    const statusCallCount = () =>
      api.get.mock.calls.filter(([url]) => String(url).includes('stripe-status')).length
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls === 1) return Promise.resolve(statusBody(true)) // mount: authoritatively connected
      if (statusCalls === 2) return Promise.reject(new Error('manual refresh failed'))
      if (statusCalls === 3) return Promise.resolve(statusBody(true)) // retry: fresh success
      return Promise.resolve(statusBody(false)) // later check: authoritative false
    })
    await reachPaymentStep()
    expect(screen.getByText('Stripe Connected')).toBeInTheDocument()
    // Manual refresh rejects while previously linked: the failure must be
    // visible AND accessible, qualified as LAST CONFIRMED (stale) — never an
    // unqualified success, and never turned into a disconnection.
    fireEvent.click(screen.getByText('Check connection status'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /couldn.t verify your stripe connection status/i,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(/last confirmed/i)
    expect(screen.getByText(/a fresh check just failed/i)).toBeInTheDocument()
    expect(screen.getByText('Stripe Connected')).toBeInTheDocument() // last-known truth preserved
    expect(screen.queryByText(/continue payment setup/i)).not.toBeInTheDocument()
    // Bounded: exactly one status GET per click; the retry button is usable again.
    expect(statusCallCount()).toBe(2)
    expect(screen.getByText('Check connection status')).toBeEnabled()
    // Retry resolves true: error + stale qualification cleared, fresh success restored.
    fireEvent.click(screen.getByText('Check connection status'))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(screen.queryByText(/a fresh check just failed/i)).not.toBeInTheDocument()
    expect(screen.getByText('Stripe Connected')).toBeInTheDocument()
    expect(statusCallCount()).toBe(3)
    // A later authoritative false still clears the linked badge (Rev3 behavior preserved).
    fireEvent.click(screen.getByText('Check connection status'))
    await waitFor(() => expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument())
    expect(screen.getByText(/continue payment setup/i)).toBeInTheDocument()
  })

  it('a failed initial status check surfaces a recoverable error instead of silently showing unconnected', async () => {
    let statusCalls = 0
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls === 1) return Promise.reject(new Error('initial status check failed'))
      return Promise.resolve(statusBody(false))
    })
    await reachPaymentStep()
    expect(await screen.findByText(/couldn.t verify your stripe connection status/i)).toBeInTheDocument()
    // Recoverable: the explicit retry path works and clears the error.
    fireEvent.click(screen.getByText('Check connection status'))
    await waitFor(() => expect(screen.queryByText(/couldn.t verify/i)).not.toBeInTheDocument())
    expect(screen.getByText('Check connection status')).toBeEnabled()
  })

  it('ignores duplicate Connect Stripe activation while a connect is pending', async () => {
    let resolveConnect: (() => void) | null = null
    mockConnect(
      () =>
        new Promise((resolve) => {
          resolveConnect = () =>
            resolve({ data: { data: { stateToken: STATE_TOKEN, authorizeUrl: AUTHORIZE_URL } } })
        }),
    )
    await reachPaymentStep()
    const button = screen.getByText('Connect Stripe')
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(button)
    act(() => {
      resolveConnect?.()
    })
    await screen.findByText('Connect Stripe')
    const connectCalls = api.post.mock.calls.filter(([url]) => String(url).includes('/finance/stripe-connect'))
    expect(connectCalls).toHaveLength(1)
  })

  it('skip finishes the tutorial only and never marks payment as connected', async () => {
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Finish'))
    expect(await screen.findByText('Setup Complete!')).toBeInTheDocument()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
    const connectCalls = api.post.mock.calls.filter(([url]) => String(url).includes('stripe-connect'))
    expect(connectCalls).toHaveLength(0)
    await screen.findByText('Workspace Home', {}, { timeout: 3000 })
  })

  it('a connect POST that resolves after unmount must not open a popup or recheck status', async () => {
    let resolveConnect: (() => void) | null = null
    mockConnect(
      () =>
        new Promise((resolve) => {
          resolveConnect = () =>
            resolve({ data: { data: { stateToken: STATE_TOKEN, authorizeUrl: AUTHORIZE_URL } } })
        }),
    )
    const { unmount } = await reachPaymentStep()
    const statusBefore = api.get.mock.calls.filter(([url]) => String(url).includes('stripe-status')).length
    fireEvent.click(screen.getByText('Connect Stripe'))
    unmount()
    await act(async () => {
      resolveConnect?.()
    })
    expect(openMock).not.toHaveBeenCalled()
    const statusAfter = api.get.mock.calls.filter(([url]) => String(url).includes('stripe-status')).length
    expect(statusAfter).toBe(statusBefore)
  })

  it("a deferred workspace switch discards the previous workspace's late status response", async () => {
    let resolveWs1: (() => void) | null = null
    let resolveWs2: (() => void) | null = null
    api.get.mockImplementation((url: string) => {
    if (url.includes('/panel/details')) return Promise.resolve({ data: { data: { hours: [] } } })
      if (url.includes('stripe-status')) {
        if (url.includes('/ws-1/')) {
          return new Promise((resolve) => {
            resolveWs1 = () => resolve(statusBody(true))
          })
        }
        if (url.includes('/ws-2/')) {
          return new Promise((resolve) => {
            resolveWs2 = () => resolve(statusBody(true))
          })
        }
      }
      if (url === '/service-catalog') {
        return Promise.resolve({
          data: { items: [{ id: 'cat-1', name: 'Hair styling', category: 'Beauty' }] },
        })
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`))
    })
    const { rerender } = await reachPaymentStep()
    rerender(wizardEl('ws-2'))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/workspace/ws-2/finance/stripe-status'))
    await walkToPayment()
    await act(async () => {
      resolveWs1?.() // ws-1's status arrives late, after the switch
    })
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
    await act(async () => {
      resolveWs2?.()
    })
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
  })

  it('manual "Check connection status" shows Checking… then confirms a later Stripe completion', async () => {
    let statusCalls = 0
    let resolveManual: (() => void) | null = null
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls <= 2) return Promise.resolve(statusBody(false)) // mount + bounded recheck
      return new Promise((resolve) => {
        resolveManual = () => resolve(statusBody(true))
      })
    })
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Check connection status')).toBeEnabled())
    fireEvent.click(screen.getByText('Check connection status'))
    expect(await screen.findByText('Checking…')).toBeInTheDocument()
    act(() => {
      resolveManual?.()
    })
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
    expect(screen.queryByText(/waiting for stripe/i)).not.toBeInTheDocument()
  })

  it('a failed manual status check shows an error and recovers on the next check', async () => {
    let statusCalls = 0
    let resolveRetry: (() => void) | null = null
    mockStatus(() => {
      statusCalls += 1
      if (statusCalls <= 2) return Promise.resolve(statusBody(false)) // mount + bounded recheck
      if (statusCalls === 3) return Promise.reject(new Error('status check failed'))
      return new Promise((resolve) => {
        resolveRetry = () => resolve(statusBody(true))
      })
    })
    await reachPaymentStep()
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Check connection status')).toBeEnabled())
    fireEvent.click(screen.getByText('Check connection status'))
    expect(await screen.findByText(/couldn.t verify your stripe connection status/i)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Check connection status')).toBeEnabled())
    fireEvent.click(screen.getByText('Check connection status'))
    act(() => {
      resolveRetry?.()
    })
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
    expect(screen.queryByText(/couldn.t verify/i)).not.toBeInTheDocument()
  })

  it('a popup-blocked setup window is a recoverable error that fires no recheck and allows retry', async () => {
    await reachPaymentStep()
    openMock.mockReturnValueOnce(null)
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/blocked the stripe setup window/i)).toBeInTheDocument()
    expect(screen.queryByText('Stripe Connected')).not.toBeInTheDocument()
    expect(screen.queryByText(/waiting for stripe/i)).not.toBeInTheDocument()
    const statusCalls = api.get.mock.calls.filter(([url]) => String(url).includes('stripe-status'))
    expect(statusCalls).toHaveLength(1) // mount check only — no recheck after a blocked popup
    // Recovery: a retry that is not popup-blocked proceeds normally.
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
    expect(openMock).toHaveBeenCalledTimes(2)
  })
})

describe('OnboardingWizard neutral linkage copy (FIX-003)', () => {
  // FIX-003: the wizard only ever proves that a Stripe connection was recorded.
  // chargesEnabled/payoutsEnabled are not read by the wizard, so the rendered
  // copy must be IDENTICAL regardless of their values and must never claim
  // readiness to receive payments or promise future automatic activation.
  const NEUTRAL = 'Stripe account connection recorded. This does not confirm payment availability.'

  it('connected with chargesEnabled=false and payoutsEnabled=false shows only the neutral connection copy, never a ready-to-receive guarantee', async () => {
    mockStatus(() =>
      Promise.resolve({
        data: {
          data: { connected: true, accountId: 'acct_test', chargesEnabled: false, payoutsEnabled: false },
        },
      }),
    )
    await reachPaymentStep()
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument()
    expect(screen.queryByText(/ready to receive payments/i)).not.toBeInTheDocument()
    expect(screen.getByText('Link your Stripe account')).toBeInTheDocument()
  })

  it('connected with chargesEnabled=true and payoutsEnabled=true shows the SAME neutral connection copy (flags are not rendered either way)', async () => {
    mockStatus(() => Promise.resolve(statusBody(true)))
    await reachPaymentStep()
    expect(await screen.findByText('Stripe Connected')).toBeInTheDocument()
    expect(screen.getByText(NEUTRAL)).toBeInTheDocument()
    expect(screen.queryByText(/ready to receive payments/i)).not.toBeInTheDocument()
    expect(screen.getByText('Link your Stripe account')).toBeInTheDocument()
  })
})

describe('OnboardingWizard same-instance workspace navigation (route-param change, NO remount)', () => {
  it('a pending connect POST is invalidated by a same-instance switch; the new workspace can connect before the old POST settles', async () => {
    const connectUrls: string[] = []
    let connectCalls = 0
    let resolveA: (() => void) | null = null
    let resolveB: (() => void) | null = null
    mockConnect((url) => {
      connectCalls += 1
      connectUrls.push(String(url))
      if (connectCalls === 1) {
        return new Promise<void>((resolve) => {
          resolveA = resolve
        })
      }
      return new Promise((resolve) => {
        resolveB = () =>
          resolve({ data: { data: { stateToken: STATE_TOKEN, authorizeUrl: AUTHORIZE_URL } } })
      })
    })
    renderSameInstanceWizard()
    await walkToPayment()
    fireEvent.click(screen.getByText('Connect Stripe')) // ws-1 connect POST (A) stays pending
    expect(await screen.findByText('Connecting...')).toBeInTheDocument()
    // Same-instance route-param navigation: step state persists, proving the
    // wizard did NOT remount (a remount would land back on the Hours step).
    fireEvent.click(screen.getByText('Go to ws-2'))
    expect(screen.getByText('Payment Setup')).toBeInTheDocument()
    // connecting is reset for the new workspace.
    expect(screen.queryByText('Connecting...')).not.toBeInTheDocument()
    expect(screen.getByText('Connect Stripe')).toBeInTheDocument()
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/workspace/ws-2/finance/stripe-status'))
    // ws-2 starts its own connect while A is still pending.
    fireEvent.click(screen.getByText('Connect Stripe'))
    expect(await screen.findByText('Connecting...')).toBeInTheDocument()
    // A settles late: no popup, no error, and B's connect stays pending.
    await act(async () => {
      resolveA?.()
    })
    expect(openMock).not.toHaveBeenCalled()
    expect(screen.queryByText(/failed to connect stripe/i)).not.toBeInTheDocument()
    expect(screen.getByText('Connecting...')).toBeInTheDocument()
    // B settles: exactly one popup, opened from B's authorizeUrl.
    await act(async () => {
      resolveB?.()
    })
    expect(openMock).toHaveBeenCalledTimes(1)
    expect(openMock).toHaveBeenCalledWith(AUTHORIZE_URL, '_blank')
    expect(connectUrls[0]).toContain('/ws-1/')
    expect(connectUrls[1]).toContain('/ws-2/')
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
  })

  it('a stale connect rejection after a same-instance switch must not surface an error or clear the new workspace\'s pending connect', async () => {
    let connectCalls = 0
    let rejectA: ((e: unknown) => void) | null = null
    let resolveB: (() => void) | null = null
    mockConnect(() => {
      connectCalls += 1
      if (connectCalls === 1) {
        return new Promise<void>((_resolve, reject) => {
          rejectA = reject
        })
      }
      return new Promise((resolve) => {
        resolveB = () =>
          resolve({ data: { data: { stateToken: STATE_TOKEN, authorizeUrl: AUTHORIZE_URL } } })
      })
    })
    renderSameInstanceWizard()
    await walkToPayment()
    fireEvent.click(screen.getByText('Connect Stripe')) // ws-1 connect POST (A) stays pending
    expect(await screen.findByText('Connecting...')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Go to ws-2'))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/workspace/ws-2/finance/stripe-status'))
    expect(screen.getByText('Connect Stripe')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Connect Stripe')) // ws-2 connect POST (B) stays pending
    expect(await screen.findByText('Connecting...')).toBeInTheDocument()
    // A rejects late: its catch must not write an old error, and its finally
    // must not clear the NEW workspace's in-flight connect.
    await act(async () => {
      rejectA?.(new Error('late ws-1 connect failure'))
    })
    expect(screen.queryByText(/failed to connect stripe/i)).not.toBeInTheDocument()
    expect(screen.getByText('Connecting...')).toBeInTheDocument()
    // B still completes normally.
    await act(async () => {
      resolveB?.()
    })
    expect(openMock).toHaveBeenCalledTimes(1)
    expect(openMock).toHaveBeenCalledWith(AUTHORIZE_URL, '_blank')
    expect(await screen.findByText(/waiting for stripe/i)).toBeInTheDocument()
    expect(screen.queryByText(/failed to connect stripe/i)).not.toBeInTheDocument()
  })
})
