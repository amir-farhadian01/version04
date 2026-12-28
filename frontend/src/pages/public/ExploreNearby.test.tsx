import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api from '../../lib/api'
import { LANGUAGES, type Language } from '../../i18n'
import { en } from '../../i18n/en'
import type { CityEvent, ExploreData } from '../../services/homeToday'
import { useUiStore } from '../../store/uiStore'
import ExploreNearby from './ExploreNearby'

vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const source = { name: 'City of Toronto', url: 'https://example.com/list' }
const updatedAt = '2026-12-28T12:00:00Z'
const event = (title: string, over: Partial<CityEvent> = {}): CityEvent => ({ id: title, title, kind: 'family', start: '2026-12-28T20:00:00Z', allDay: false, place: `${title} place`, distanceKm: 5, free: false, url: null, ...over })
const full: ExploreData = {
  fromPerson: false,
  events: { source, updatedAt, data: [event('Far today', { distanceKm: 9 }), event('Near tomorrow', { start: '2026-12-29T20:00:00Z', distanceKm: 1, free: true }), event('Near today', { distanceKm: 2, kind: 'food' })] },
  picks: [{ id: 'p1', type: 'freeWeekend', source, updatedAt, events: [event('Skating', { free: true }), event('Lights', { free: true })] }],
  news: [{ id: 'n1', title: 'New bus line', summary: null, publishedAt: updatedAt }],
}
const show = (data: ExploreData = full) => {
  vi.mocked(api.post).mockResolvedValue({ data: { data } })
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><ExploreNearby /></MemoryRouter></QueryClientProvider>)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-28T17:00:00Z') })
  useUiStore.setState({ language: 'en' })
})
afterEach(() => { vi.useRealTimers(); vi.resetAllMocks() })

it('lists events by day, nearest first, each with its source', async () => {
  show()
  const today = (await screen.findByRole('heading', { name: 'today' })).closest('section')!
  expect(within(today).getAllByRole('listitem').map((row) => row.querySelector('bdi')?.textContent)).toEqual(['Near today', 'Far today'])
  expect(screen.getByRole('heading', { name: 'tomorrow' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '2 free things this weekend' })).toBeInTheDocument()
  expect(screen.getByText('Chosen by the Neighborly team')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: 'City of Toronto' })).toHaveLength(2)
  expect(screen.getByRole('link', { name: /New bus line/ })).toHaveAttribute('href', '/home/news/n1')
})

it('shows only what was chosen', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Food' }))
  expect(screen.getByText('Near today')).toBeInTheDocument()
  expect(screen.queryByText('Far today')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Sports' }))
  expect(screen.getByText('Nothing for this choice.')).toBeInTheDocument()
})

it('asks for the place only when the person wants it, and sends it roughly', async () => {
  const getCurrentPosition = vi.fn((done: PositionCallback) => done({ coords: { latitude: 43.84471, longitude: -79.37949 } } as GeolocationPosition))
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
  show()
  const button = await screen.findByRole('button', { name: 'Use my location' })
  expect(api.post).toHaveBeenLastCalledWith('/home/explore', {})
  fireEvent.click(button)
  await vi.waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/home/explore', { lat: 43.845, lng: -79.379 }))
  vi.unstubAllGlobals()
})

it('says so when the list is silent, and after a failure', async () => {
  const { unmount } = show({ ...full, events: null, picks: [], news: [] })
  expect(await screen.findByText('The event list is not here right now.')).toBeInTheDocument()
  unmount()
  vi.mocked(api.post).mockRejectedValueOnce(new Error('offline'))
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><ExploreNearby /></MemoryRouter></QueryClientProvider>)
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
})

it.each((Object.keys(LANGUAGES) as Language[]).filter((language) => language !== 'en'))('has no English left in %s', async (language) => {
  useUiStore.setState({ language })
  const { container } = show()
  await screen.findAllByText('Near today')
  // Two words are the same in French.
  const english = new Set(Object.values(en).filter((words) => !(language === 'fr' && ['Arts', 'Sports'].includes(words))))
  expect([...container.querySelectorAll('*')].map((node) => (node.children.length === 0 ? node.textContent : null)).filter((words) => words && english.has(words))).toEqual([])
  expect(container.querySelector('[dir]')).toHaveAttribute('dir', LANGUAGES[language].dir)
})
