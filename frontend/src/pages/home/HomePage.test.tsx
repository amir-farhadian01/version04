import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import HomePage from './HomePage'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const article = {
  id: 'n1', title: 'Street festival', summary: null, category: 'events', imageUrl: null, isFeatured: false, publishedAt: '2026-12-27T10:00:00.000Z',
}

function open(news: unknown[]) {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/home/news') return { data: { data: news, total: news.length } }
    if (url === '/home/weather') return { data: { data: { enabled: false } } }
    if (url === '/service-catalog') return { data: { items: Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, name: `Service ${i}`, category: 'Home' })) } }
    return { data: { data: [] } }
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><HomePage /></MemoryRouter>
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
  expect(screen.queryByRole('link', { name: 'My orders' })).toBeNull()
})

it('lists services that start a request', async () => {
  open([])
  expect(await screen.findByRole('link', { name: /Service 0/ })).toHaveAttribute('href', '/order/new?serviceId=s0')
  expect(screen.queryByText('Service 6')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show all 7 services' }))
  expect(screen.getByText('Service 6')).toBeInTheDocument()
})

it('shows the news when there is some', async () => {
  open([article])
  expect(await screen.findByText('Local news and events')).toBeInTheDocument()
  expect(await screen.findByText('Street festival')).toBeInTheDocument()
})

it('greets by the time of day and leads a signed-in person to their orders', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 27, 16, 0))
  useAuthStore.setState({ user: { id: 'u1', email: 'sam@example.com', displayName: 'Sam Client' } as never, token: 'synthetic' })
  open([])
  expect(screen.getByRole('heading', { name: 'Good afternoon, Sam' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/app/orders')
})
