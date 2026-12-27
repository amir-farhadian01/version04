import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../lib/api'
import BusinessDashboard from '../BusinessDashboard'
import ClientDetail from '../ClientDetail'
import Clients from '../Clients'
import Finance from '../Finance'

vi.mock('../../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))

const customer = {
  id: 'c1', displayName: 'Sam Client', firstName: 'Sam', lastName: 'Client', avatarUrl: null, email: 'sam@example.com', phone: null,
}

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/business/:workspaceId" element={<BusinessDashboard />} />
        <Route path="/business/:workspaceId/clients" element={<Clients />} />
        <Route path="/business/:workspaceId/clients/:customerId" element={<ClientDetail />} />
        <Route path="/business/:workspaceId/finance" element={<Finance />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('clients and money of a business', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists the clients the server sends, in dollars, and opens one', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      url.endsWith('/crm/customers')
        ? { data: { data: [{ ...customer, totalOrders: 3, totalSpent: 270, completedOrders: 1, lastOrderDate: null }], total: 21, page: 1, pageSize: 20 } }
        : { data: { customer, orders: [], notes: [] } })
    open('/business/w1/clients')

    expect(await screen.findByText('21 customers')).toBeInTheDocument()
    expect(screen.getByText('$270.00')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Sam Client'))
    expect(await screen.findByText('Client Details')).toBeInTheDocument()
    expect(api.get).toHaveBeenLastCalledWith('/workspace/w1/crm/customers/c1')
  })

  it('starts a search on the first page and ignores an answer that comes too late', async () => {
    const row = (id: string, displayName: string) => ({ ...customer, id, displayName, totalOrders: 1, totalSpent: 0, completedOrders: 0, lastOrderDate: null })
    let answerLate: (value: unknown) => void = () => {}
    vi.mocked(api.get).mockImplementation(async (_url, config) => {
      const { page, search } = config?.params as { page: number; search?: string }
      if (search) return { data: { data: [row('c9', 'Found')], total: 1 } }
      if (page === 2) return new Promise((resolve) => { answerLate = resolve })
      return { data: { data: [row('c1', 'First page')], total: 21 } }
    })
    open('/business/w1/clients')

    fireEvent.click(await screen.findByText('Next'))
    const search = screen.getByPlaceholderText('Search customers...')
    fireEvent.change(search, { target: { value: 'fo' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(await screen.findByText('Found')).toBeInTheDocument()
    expect(api.get).toHaveBeenLastCalledWith(expect.any(String), { params: { page: 1, pageSize: 20, search: 'fo' } })

    await act(async () => answerLate({ data: { data: [row('c2', 'Too late')], total: 21 } }))
    expect(screen.queryByText('Too late')).toBeNull()
  })

  it('does not say "no customers" when loading failed', async () => {
    vi.mocked(api.get).mockRejectedValue({ response: { data: { error: 'Try again' } } })
    open('/business/w1/clients')

    expect(await screen.findByText('Try again')).toBeInTheDocument()
    expect(screen.queryByText(/No customers yet/)).toBeNull()
  })

  it('shows the orders, notes and reviews of a client', async () => {
    const at = '2026-12-27T10:00:00.000Z'
    vi.mocked(api.get).mockResolvedValue({
      data: {
        customer,
        orders: [
          { id: 'o1', serviceName: 'Oil change', packageName: 'Basic', amount: 95, status: 'completed', createdAt: at, review: { rating: 5, text: 'Great work', createdAt: at } },
          { id: 'o2', serviceName: 'Painting', packageName: null, amount: 80.5, status: 'contracted', createdAt: at, review: null },
        ],
        notes: [{ id: 'n1', content: 'Has a dog', author: { displayName: 'Pat' }, createdAt: at, updatedAt: at, archivedAt: null }],
      },
    })
    open('/business/w1/clients/c1')

    expect(await screen.findByText('$175.50')).toBeInTheDocument()
    expect(screen.getByText('$95.00')).toBeInTheDocument()
    fireEvent.click(screen.getByText(/^notes/))
    expect(screen.getByText('Has a dog')).toBeInTheDocument()
    expect(screen.getByText(/Pat/)).toBeInTheDocument()
    fireEvent.click(screen.getByText('reviews'))
    expect(screen.getByText('Great work')).toBeInTheDocument()
  })

  it('shows the dashboard amounts in dollars', async () => {
    const createdAt = '2026-12-27T10:00:00.000Z'
    vi.mocked(api.get).mockResolvedValue({
      data: {
        activeOrders: 1, pendingQuotes: 0, todayAppointments: 0, revenueThisMonth: 120,
        pipeline: [], upcomingAppointments: [], staff: [], recentActivity: [],
        recentOrders: [{ id: 'o1', title: 'Oil change', description: null, total: 95, status: 'contracted', createdAt }],
        topCustomers: [{ userId: 'c1', displayName: 'Sam Client', totalSpent: 270, orderCount: 3 }],
      },
    })
    open('/business/w1')

    expect(await screen.findByText('$120.00')).toBeInTheDocument()
    expect(screen.getByText('$95.00')).toBeInTheDocument()
    expect(screen.getByText('$270.00')).toBeInTheDocument()
  })

  it('shows the finance figures in dollars', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        summary: { estimatedEarnings: 95, pendingAmount: 270, completedJobCount: 1, disputedJobCount: 0 },
        pipeline: [], ledger: [], invoices: [],
      },
    })
    open('/business/w1/finance')

    expect(await screen.findByText('$95.00')).toBeInTheDocument()
    expect(screen.getByText('$270.00')).toBeInTheDocument()
  })
})
