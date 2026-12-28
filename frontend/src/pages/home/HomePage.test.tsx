import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { LANGUAGES, type Language } from '../../i18n'
import { en } from '../../i18n/en'
import { useAuthStore } from '../../store/authStore'
import { useUiStore } from '../../store/uiStore'
import { nextOrder } from '../../components/home/NextBooking'
import HomePage from './HomePage'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const at = '2026-12-28T17:00:00.000Z'
const section = (data: unknown, name = 'Source') => ({ data, source: { name, url: 'https://example.com/source' }, updatedAt: at })
const events = Array.from({ length: 5 }, (_, i) => ({ id: `e${i}`, title: `Event ${i}`, start: '2027-01-01T22:00:00.000Z', allDay: false, place: 'A square', distanceKm: 12, free: i === 0, url: i ? null : 'https://example.com/e0' }))
const full = {
  area: { name: 'Richmond Hill' },
  weather: section({
    tempC: -3, sky: 'snow', station: 'King City North',
    forecast: [{ date: '2026-12-28', night: false, sky: 'mixed', chance: false, tempC: 1 }, { date: '2026-12-28', night: true, sky: 'mixed', chance: true, tempC: -7 }],
    warnings: [{ en: 'Snow squall warning', fr: 'Avertissement de bourrasques', url: 'https://example.com/w' }],
  }, 'Environment Canada'),
  gas: section({ centsPerLitre: 147, weekOf: '2026-12-21' }, 'Ontario'),
  events: section(events, 'City of Toronto'),
  canAsk: true,
}
const place = (id: string, name: string) => ({ id, name, address: '1 Yonge St', distanceKm: 0.4, lat: 43.87, lng: -79.43 })
const places = { ...section({ food: [place('p1', 'Noodle House')], coffee: [place('p2', 'Bean Bar')], groceries: [place('p3', 'Green Market')] }, 'Overture Maps'), fromPerson: false }

function answer(values: { today?: unknown; news?: unknown[]; orders?: unknown[] } = {}) {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/home/today') return { data: { data: values.today ?? full } }
    if (url === '/home/news') return { data: { data: values.news ?? [], total: 0 } }
    if (url === '/service-catalog') return { data: { items: [{ id: 's1', name: 'Emergency Plumbing' }] } }
    if (url === '/orders/me') return { data: { items: values.orders ?? [] } }
    return { data: { data: [] } }
  })
  vi.mocked(api.post).mockImplementation(async (url: string, body: unknown) =>
    ({ data: { data: url === '/home/ask' ? { answer: 'Skating.' } : { ...places, fromPerson: 'lat' in (body as object) } } }))
}

const Place = () => <p>at {useLocation().pathname}</p>

function show(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><Routes><Route path="/" element={<HomePage />} /><Route path="*" element={<Place />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(at) })
  useAuthStore.setState({ user: null, token: null })
  useUiStore.setState({ language: 'en' })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks() })

it('shows today with its sources to somebody without an account', async () => {
  answer(); show()
  expect(await screen.findByText('Richmond Hill')).toBeInTheDocument()
  expect(screen.getByText('-3°')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Snow squall warning' })).toBeInTheDocument()
  expect(screen.getByText('Partly cloudy possible')).toBeInTheDocument()
  expect(screen.getByText('147.0¢')).toBeInTheDocument()
  for (const name of ['Environment Canada', 'Ontario', 'City of Toronto']) expect(screen.getByRole('link', { name })).toHaveAttribute('href', 'https://example.com/source')
  expect(screen.getAllByText(/updated today, 12:00/).length).toBeGreaterThan(0)
  expect(screen.queryByText('Event 4')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show all 5' }))
  expect(screen.getByText('Event 4')).toBeInTheDocument()
  expect(api.get).not.toHaveBeenCalledWith('/orders/me', expect.anything())
})

it('hides a section whose source is silent', async () => {
  answer({ today: { ...full, weather: null, gas: null, events: null, canAsk: false } }); show()
  expect(await screen.findByText('Noodle House')).toBeInTheDocument()
  for (const name of ['Gas', 'Things to do in Toronto', 'Ask', 'Local news']) expect(screen.queryByRole('heading', { name })).toBeNull()
  expect(screen.queryByText('Now')).toBeNull()
})

it('says when today did not load and tries again', async () => {
  vi.mocked(api.get).mockRejectedValue(new Error('503')); show()
  const again = await screen.findByRole('button', { name: 'Try again' })
  answer()
  fireEvent.click(again)
  expect(await screen.findByText('Richmond Hill')).toBeInTheDocument()
})

it('lists places by kind and sends only a rough position', async () => {
  answer()
  vi.stubGlobal('navigator', { ...navigator, languages: ['en'], geolocation: { getCurrentPosition: (done: (at: unknown) => void) => done({ coords: { latitude: 43.876543, longitude: -79.438765 } }) } })
  show()
  expect(await screen.findByText('Noodle House')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Coffee' }))
  expect(screen.getByText('Bean Bar')).toBeInTheDocument()
  expect(screen.queryByText('Noodle House')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }))
  expect(await screen.findByText('Nearest to where you are')).toBeInTheDocument()
  expect(api.post).toHaveBeenLastCalledWith('/home/places', { lat: 43.877, lng: -79.439 })
})

it('keeps the list, and claims nothing about the person, while and after a position fails to be used', async () => {
  answer()
  vi.stubGlobal('navigator', { ...navigator, languages: ['en'], geolocation: { getCurrentPosition: (done: (at: unknown) => void) => done({ coords: { latitude: 43.87, longitude: -79.43 } }) } })
  show()
  await screen.findByText('Noodle House')
  let fail = () => {}
  vi.mocked(api.post).mockImplementation(() => new Promise((_, reject) => { fail = () => reject(new Error('429')) }))
  fireEvent.click(screen.getByRole('button', { name: 'Use my location' }))
  await vi.waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/home/places', { lat: 43.87, lng: -79.43 }))
  expect(screen.queryByText(/outside Richmond Hill/)).toBeNull()
  fail()
  expect(await screen.findByText('We could not get your location.')).toBeInTheDocument()
  expect(screen.getByText('Noodle House')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Use my location' })).toBeInTheDocument()
})

it('shows an alert with how serious it is, its source and time', async () => {
  answer()
  const get = vi.mocked(api.get).getMockImplementation()!
  vi.mocked(api.get).mockImplementation(async (url: string) => (url === '/home/alerts' ? { data: { data: [{ id: 'a1', title: 'Water main break', description: null, severity: 'critical', source: 'York Region', updatedAt: at }] } } : get(url)))
  show()
  const alert = await screen.findByRole('region', { name: 'Urgent' })
  expect(alert).toHaveTextContent('Water main break')
  expect(alert).toHaveTextContent(/York Region · updated today/)
})

it('keeps the list when the position is refused', async () => {
  answer()
  vi.stubGlobal('navigator', { ...navigator, languages: ['en'], geolocation: { getCurrentPosition: (_: unknown, fail: () => void) => fail() } })
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Use my location' }))
  expect(await screen.findByText('We could not get your location.')).toBeInTheDocument()
  expect(screen.getByText('Noodle House')).toBeInTheDocument()
})

it('starts a request from a job, with the service when the catalogue has it', async () => {
  answer(); show()
  await vi.waitFor(() => expect(screen.getByRole('link', { name: 'Plumber' })).toHaveAttribute('href', '/order/new?serviceId=s1'))
  expect(screen.getByRole('link', { name: 'Car repair' })).toHaveAttribute('href', '/order/new')
  fireEvent.click(screen.getByRole('link', { name: 'Something else' }))
  expect(await screen.findByText('at /order/new')).toBeInTheDocument()
})

it('answers a question', async () => {
  answer(); show()
  fireEvent.change(await screen.findByRole('textbox', { name: 'Your question' }), { target: { value: 'What can we do?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }))
  expect(await screen.findByText('Skating.')).toBeInTheDocument()
})

it('shows the news when there is some', async () => {
  answer({ news: [{ id: 'n1', title: 'Street festival', summary: null, category: 'events', imageUrl: null, isFeatured: false, publishedAt: at }] }); show()
  expect(await screen.findByRole('link', { name: /Street festival/ })).toHaveAttribute('href', '/home/news/n1')
})

it.each((Object.keys(LANGUAGES) as Language[]).filter((language) => language !== 'en'))('leaves no English of the app on the page in %s', async (language) => {
  useUiStore.setState({ language })
  answer()
  show()
  await screen.findByText('Noodle House')
  await screen.findByText('Event 0')
  const page = screen.getByRole('heading', { level: 1 }).closest('[lang]')!
  expect(page).toHaveAttribute('lang', language)
  expect(page).toHaveAttribute('dir', LANGUAGES[language].dir)
  const text = [...page.querySelectorAll('*')].flatMap((node) => [...node.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent!.trim()))
  const same = Object.values(en).filter((words) => /[a-z]{3}/i.test(words) && !Object.values(LANGUAGES[language].words).includes(words))
  expect(text.filter((words) => same.includes(words))).toEqual([])
})

const order = (id: string, status: string, scheduledAt: string | null) => ({ id, status, scheduledAt, scheduleFlexibility: 'asap', serviceCatalog: { name: `Order ${id}` } }) as never

it('leads a signed-in person to the next booking', async () => {
  useAuthStore.setState({ user: { id: 'u1', email: 'sam@example.com', displayName: 'Sam Client' } as never, token: 'synthetic' })
  answer({ orders: [order('o1', 'matched', null)] })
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
