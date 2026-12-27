import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { nextOrder } from '../../components/home/NextBooking'
import HomePage from './HomePage'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const article = {
  id: 'n1', title: 'Street festival', summary: null, category: 'events', imageUrl: null, isFeatured: false, publishedAt: '2026-12-27T10:00:00.000Z',
}

function open(news: unknown[]) {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/home/news') return { data: { data: news, total: news.length } }
    if (url === '/home/weather') return { data: { data: { enabled: false } } }
    if (url === '/home/search') return { data: { data: [{ id: 'b1', type: 'business', title: 'Prime Services', subtitle: null, imageUrl: null }] } }
    if (url === '/service-catalog') return { data: { items: Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, name: `Service ${i}`, category: 'Home' })) } }
    return { data: { data: [] } }
  })
  show()
}

const Place = () => <p>at {useLocation().pathname}</p>

function show(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><Routes><Route path="/" element={<HomePage />} /><Route path="*" element={<Place />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => { useAuthStore.setState({ user: null, token: null }) })
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

it('starts with the search and leaves out empty weather and news', async () => {
  open([])
  expect(screen.getByRole('textbox', { name: 'Search for a service' })).toBeInTheDocument()
  await vi.waitFor(() => expect(api.get).toHaveBeenCalledWith('/home/news', expect.anything()))
  expect(screen.queryByText('Local news and events')).toBeNull()
  expect(screen.queryByText(/unavailable/)).toBeNull()
  expect(api.get).not.toHaveBeenCalledWith('/orders/me', expect.anything())
})

it('lists services that start a request', async () => {
  open([])
  expect(await screen.findByRole('link', { name: /Service 0/ })).toHaveAttribute('href', '/order/new?serviceId=s0')
  expect(screen.queryByText('Service 6')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show all 7 services' }))
  expect(screen.getByText('Service 6')).toBeInTheDocument()
})

it('says when the services did not load and tries again', async () => {
  open([])
  await screen.findByText('Service 0')
  cleanup()
  let failed = false
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url !== '/service-catalog') return { data: { data: [] } }
    if (!failed) { failed = true; throw new Error('429') }
    return { data: { items: [{ id: 's9', name: 'Service 9', category: null }] } }
  })
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Service 9')).toBeInTheDocument()
})

it('keeps a list it already has when a refresh fails', async () => {
  vi.mocked(api.get).mockRejectedValue(new Error('429'))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['service-catalog'], [{ id: 's1', name: 'Service 1', category: null }], { updatedAt: 1 })
  show(client)
  await vi.waitFor(() => expect(client.getQueryState(['service-catalog'])?.status).toBe('error'))
  expect(screen.getByText('Service 1')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
})

it('opens a business that was found', async () => {
  open([])
  fireEvent.change(screen.getByRole('textbox', { name: 'Search for a service' }), { target: { value: 'Prime' } })
  fireEvent.click(await screen.findByText('Prime Services', undefined, { timeout: 3000 }))
  expect(await screen.findByText('at /biz/b1')).toBeInTheDocument()
})

it('shows the news when there is some', async () => {
  open([article])
  expect(await screen.findByText('Local news and events')).toBeInTheDocument()
  expect(await screen.findByText('Street festival')).toBeInTheDocument()
})

const order = (id: string, status: string, scheduledAt: string | null) => ({ id, status, scheduledAt, scheduleFlexibility: 'asap', serviceCatalog: { name: `Order ${id}` } }) as never

it('leads a signed-in person to the next booking', async () => {
  useAuthStore.setState({ user: { id: 'u1', email: 'sam@example.com', displayName: 'Sam Client' } as never, token: 'synthetic' })
  vi.mocked(api.get).mockImplementation(async (url: string) => ({
    data: url === '/orders/me' ? { items: [order('o1', 'matched', null)] } : url === '/service-catalog' ? { items: [] } : { data: [] },
  }))
  show()
  expect(await screen.findByRole('link', { name: /Needs your answer.*Order o1/ })).toHaveAttribute('href', '/orders/o1')
})

it('picks the order that matters now', () => {
  const now = Date.parse('2027-01-01T12:00:00Z')
  const started = order('started', 'contracted', '2027-01-01T11:30:00Z')
  const past = order('past', 'contracted', '2026-12-30T12:00:00Z')
  const late = order('late', 'contracted', '2027-01-09T12:00:00Z')
  const soon = order('soon', 'contracted', '2027-01-02T12:00:00Z')
  const open = order('open', 'contracted', null)
  const running = order('running', 'in_progress', '2026-12-31T12:00:00Z')
  expect(nextOrder([past], now)).toBeUndefined()
  expect(nextOrder([past, open], now)).toBe(open)
  expect(nextOrder([open, late, soon], now)).toBe(soon)
  expect(nextOrder([soon, started], now)).toBe(started)
  const today = order('today', 'contracted', '2027-01-01T13:00:00Z')
  expect(nextOrder([started, soon, today], now)).toBe(today)
  expect(nextOrder([soon, running], now)).toBe(running)
  expect(nextOrder([running, order('m', 'matched', null)], now)).toMatchObject({ id: 'm' })
})
