// @vitest-environment jsdom
// Focused regression for audit F05 / ADMIN-DASHBOARD-TRUTH-001:
// the Admin Dashboard must never present a "Disputes" action or metric, and the
// preserved quick actions (Users / KYC / Orders) must route to their genuine
// admin destinations with the real KYC count.
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminDashboard from './Dashboard'

const mocks = vi.hoisted(() => ({
  navSpy: vi.fn(),
}))

vi.mock('../lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getApiError: (error: unknown, fallback: string): string =>
    error instanceof Error ? error.message : fallback,
}))

// Keep the real Router components (MemoryRouter) but capture navigate targets.
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mocks.navSpy }
})

const apiModule = await import('../lib/api')
const mockedGet = apiModule.default.get as unknown as Mock

const statsResponse = {
  totalUsers: 123,
  kycPending: 7,
  activeOrders: 45,
  ordersToday: 6,
  totalProviders: 21,
  matchRate: 82,
  avgTimeToMatch: 90,
  revenueTotal: 15000,
  revenuePending: 500,
}

beforeEach(() => {
  vi.clearAllMocks()
  mockedGet.mockImplementation((url: string) => {
    if (url === '/admin/stats') return Promise.resolve({ data: statsResponse })
    if (url === '/admin/audit-log') return Promise.resolve({ data: { items: [] } })
    return Promise.reject(new Error(`unexpected GET ${url}`))
  })
})

afterEach(() => {
  cleanup()
})

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AdminDashboard />
    </MemoryRouter>,
  )
}

describe('AdminDashboard disputes truth (F05 regression)', () => {
  it('renders no Disputes action or metric anywhere, while genuine KYC count stays', async () => {
    renderDashboard()

    // Preserved genuine quick actions are present.
    expect(await screen.findByRole('button', { name: /Manage Users/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /KYC Reviews/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /platform orders/i })).toBeInTheDocument()

    // KYC quick action shows the real kycPending value from /admin/stats.
    await waitFor(() =>
      expect(screen.getByText('7 pending identity verifications')).toBeInTheDocument(),
    )

    // Acceptance: Disputes never appears as an action or a kyc-derived count.
    expect(screen.queryByRole('button', { name: /disputes/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/disputes/i)).not.toBeInTheDocument()

    // Genuine Pending KYC stat card still shows the kycPending value.
    expect(screen.getByText('Pending KYC')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
  })

  it('routes the preserved quick actions to their genuine admin destinations', async () => {
    renderDashboard()

    fireEvent.click(await screen.findByRole('button', { name: /Manage Users/i }))
    expect(mocks.navSpy).toHaveBeenCalledWith('/admin/users')

    fireEvent.click(screen.getByRole('button', { name: /KYC Reviews/i }))
    expect(mocks.navSpy).toHaveBeenCalledWith('/admin/kyc')

    fireEvent.click(screen.getByRole('button', { name: /platform orders/i }))
    expect(mocks.navSpy).toHaveBeenCalledWith('/admin/orders')

    // Only the three genuine actions exist — no fourth (disputes) action to click.
    expect(mocks.navSpy).toHaveBeenCalledTimes(3)
  })

  it('shows no Active Disputes status card and keeps the Orders Today status', async () => {
    renderDashboard()

    expect(await screen.findByText('API Status')).toBeInTheDocument()
    expect(screen.queryByText('Active Disputes')).not.toBeInTheDocument()
    expect(screen.getByText('Orders Today')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByText('6 new orders')).toBeInTheDocument(),
    )
  })
})
