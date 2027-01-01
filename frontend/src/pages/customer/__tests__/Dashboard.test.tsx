import { render, screen, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { MyOrdersResponse, OrderListItem } from '../../../services/orders'
import CustomerDashboard from '../Dashboard'

// ── Mock the orders service ──────────────────────────────────────────────────

const mockGetMyOrders = vi.hoisted(() => vi.fn())

vi.mock('../../../services/orders', () => ({
  getMyOrders: mockGetMyOrders,
}))

// ── Helpers ──────────────────────────────────────────────────────────────────

function createMockOrder(overrides: Partial<OrderListItem> = {}): OrderListItem {
  return {
    id: 'order-1',
    status: 'submitted',
    phase: 'order',
    createdAt: '2026-05-01T12:00:00Z',
    updatedAt: new Date().toISOString(),
    urgency: 'standard',
    budget: null,
    serviceCatalog: {
      id: 'cat-1',
      name: 'Plumbing Repair',
      breadcrumb: [{ id: 'cat-1', name: 'Plumbing', parentId: null }],
    },
    matchedProviderId: null,
    matchedSummary: null,
    payment: null,
    review: null,
    ...overrides,
  }
}

function createMockResponse(items: OrderListItem[]): MyOrdersResponse {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 20,
  }
}

// ── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  mockGetMyOrders.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function renderDashboard() {
  return render(
    <MemoryRouter>
      <CustomerDashboard />
    </MemoryRouter>
  )
}

// ── Tests ────────────────────────────────────────────────────────────────────

describe('CustomerDashboard', () => {
  it('renders loading state initially', () => {
    mockGetMyOrders.mockReturnValue(new Promise(() => {}))

    renderDashboard()

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('renders orders after successful fetch', async () => {
    const orders = [
      createMockOrder({
        id: '1',
        status: 'submitted',
        serviceCatalog: { id: 'cat-1', name: 'Plumbing Repair', breadcrumb: [] },
      }),
      createMockOrder({
        id: '2',
        status: 'in_progress',
        serviceCatalog: { id: 'cat-2', name: 'Electrical Work', breadcrumb: [] },
      }),
    ]
    mockGetMyOrders.mockResolvedValue(createMockResponse(orders))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Plumbing Repair')).toBeInTheDocument()
    })

    expect(screen.getByText('Electrical Work')).toBeInTheDocument()
    expect(screen.getByText('Active (2)')).toBeInTheDocument()
  })

  it('shows empty state when no orders', async () => {
    mockGetMyOrders.mockResolvedValue(createMockResponse([]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('No orders yet')).toBeInTheDocument()
    })

    expect(screen.getByRole('link', { name: 'Request a job' })).toBeInTheDocument()
  })

  it('shows error state on fetch failure', async () => {
    mockGetMyOrders.mockRejectedValue(new Error('Network error'))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Failed to load orders')).toBeInTheDocument()
    })

    expect(screen.getByText('Try again')).toBeInTheDocument()
  })

  it('separates active and past orders', async () => {
    const orders = [
      createMockOrder({ id: '1', status: 'submitted' }),
      createMockOrder({ id: '2', status: 'completed' }),
      createMockOrder({ id: '3', status: 'in_progress' }),
      createMockOrder({ id: '4', status: 'cancelled' }),
    ]
    mockGetMyOrders.mockResolvedValue(createMockResponse(orders))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Active (2)')).toBeInTheDocument()
    })

    expect(screen.getByText('Past orders')).toBeInTheDocument()
  })

  it('asks for active orders apart, so past ones never push them away', async () => {
    mockGetMyOrders.mockImplementation(async ({ status }: { status: string[] }) => createMockResponse(
      status.includes('contracted') ? [createMockOrder({ id: 'a', status: 'contracted' })] : [createMockOrder({ id: 'p', status: 'cancelled' })],
    ))
    renderDashboard()
    expect(await screen.findByText('Active (1)')).toBeInTheDocument()
    expect(screen.getByText('Past orders')).toBeInTheDocument()
  })

  it('keeps unfinished requests in the list', async () => {
    mockGetMyOrders.mockImplementation(async ({ status }: { status: string[] }) => createMockResponse(
      status.includes('draft') ? [createMockOrder({ id: 'd', status: 'draft' })] : [],
    ))
    renderDashboard()
    expect(await screen.findByText('Active (1)')).toBeInTheDocument()
  })

  it('polls for updates every 20 seconds', async () => {
    mockGetMyOrders.mockResolvedValue(createMockResponse([]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('No orders yet')).toBeInTheDocument()
    })

    expect(mockGetMyOrders).toHaveBeenCalledTimes(2)

    // Advance 20 seconds
    await act(async () => {
      vi.advanceTimersByTime(20000)
    })

    expect(mockGetMyOrders).toHaveBeenCalledTimes(4)

    // Advance another 20 seconds
    await act(async () => {
      vi.advanceTimersByTime(20000)
    })

    expect(mockGetMyOrders).toHaveBeenCalledTimes(6)
  })

  it('displays matched provider info when available', async () => {
    const order = createMockOrder({
      id: '1',
      status: 'in_progress',
      matchedSummary: {
        provider: { id: 'p1', displayName: 'Mike R.' },
        workspace: { id: 'w1', name: "Mike's Plumbing" },
        package: { id: 'pkg1', name: 'Standard Fix', finalPrice: 149, currency: 'USD' },
      },
    })
    mockGetMyOrders.mockResolvedValue(createMockResponse([order]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText((content) => content.includes("Mike's Plumbing"))).toBeInTheDocument()
    })
  })

  it('displays status badge with correct label and color', async () => {
    const order = createMockOrder({ id: '1', status: 'in_progress' })
    mockGetMyOrders.mockResolvedValue(createMockResponse([order]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('In progress')).toBeInTheDocument()
    })

    const badge = screen.getByText('In progress')
    expect(badge.className).toContain('bg-nh-primary/20')
    expect(badge.className).toContain('text-nh-primary')
  })

  // ── New F1 Tests ──────────────────────────────────────────────────────────

  it('shows the time and price of a booking and invents no progress', async () => {
    mockGetMyOrders.mockResolvedValue(createMockResponse([createMockOrder({
      status: 'contracted',
      scheduleFlexibility: 'asap',
      matchedSummary: {
        provider: { id: 'p1', displayName: 'Mike R.' },
        workspace: { id: 'w1', name: "Mike's Plumbing" },
        package: { id: 'pkg1', name: 'Standard Fix', finalPrice: 149, currency: 'CAD' },
      },
    })]))

    renderDashboard()

    expect(await screen.findByText('As soon as possible')).toBeInTheDocument()
    expect(screen.getByText('$149.00')).toBeInTheDocument()
    expect(screen.queryByText(/completed|remaining/)).toBeNull()
  })

  it('says what to do when a business waits for the answer of the customer', async () => {
    mockGetMyOrders.mockResolvedValue(createMockResponse([createMockOrder({ status: 'matched' })]))

    renderDashboard()

    expect(await screen.findByText('Needs your answer')).toBeInTheDocument()
    expect(screen.getByText(/accept this business or look for another/)).toBeInTheDocument()
  })

  it('displays payment info when payment is available', async () => {
    const order = createMockOrder({
      id: '1',
      status: 'paid',
      updatedAt: new Date().toISOString(),
      urgency: 'standard',
      payment: {
        amount: 5000, // $50.00 in cents
        status: 'CAPTURED',
        escrowReleaseAt: '2026-06-01T00:00:00Z',
      },
    })
    mockGetMyOrders.mockResolvedValue(createMockResponse([order]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('$50.00')).toBeInTheDocument()
    })

    expect(screen.getByText('Received')).toBeInTheDocument()
  })

  it('shows payment status with correct color class', async () => {
    const order = createMockOrder({
      id: '1',
      status: 'paid',
      updatedAt: new Date().toISOString(),
      urgency: 'standard',
      payment: {
        amount: 10000,
        status: 'CAPTURED',
        escrowReleaseAt: null,
      },
    })
    mockGetMyOrders.mockResolvedValue(createMockResponse([order]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText('Received')).toBeInTheDocument()
    })

    const paymentBadge = screen.getByText('Received')
    expect(paymentBadge.className).toContain('bg-nh-success/20')
    expect(paymentBadge.className).toContain('text-nh-success')
  })

  it('shows escrow release date when set', async () => {
    const order = createMockOrder({
      id: '1',
      status: 'paid',
      updatedAt: new Date().toISOString(),
      urgency: 'standard',
      payment: {
        amount: 7500,
        status: 'CAPTURED',
        escrowReleaseAt: '2026-06-15T00:00:00Z',
      },
    })
    mockGetMyOrders.mockResolvedValue(createMockResponse([order]))

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText(/Escrow release/)).toBeInTheDocument()
    })
  })
})
