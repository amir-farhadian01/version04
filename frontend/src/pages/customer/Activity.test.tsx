import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import Activity, { parseNotifications } from './Activity.js'
import api from '../../lib/api.js'
import { speak } from '../../i18n'
import { useUiStore } from '../../store/uiStore.js'

const mockedGet = vi.mocked(api.get)

vi.mock('../../lib/api.js', () => ({ default: { get: vi.fn(), put: vi.fn(async () => ({})) } }))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mockedGet.mockReset()
})

interface FixtureOverrides {
  id?: string
  title?: string
  message?: string
  type?: string
  read?: boolean
  createdAt?: string
  category?: string
  link?: string | null
}

function fixture(overrides: FixtureOverrides = {}) {
  return {
    id: 'n1',
    title: 'Contract approved',
    message: 'Your electrical repair contract was approved.',
    type: 'contract_approved',
    read: false,
    link: null as string | null,
    createdAt: '2026-11-04T10:00:00.000Z',
    category: 'request',
    ...overrides,
  }
}

function renderActivity() {
  render(
    <MemoryRouter>
      <Activity />
    </MemoryRouter>,
  )
}

const DEMO_TEXT = [/Mike/, /Sarah/, /\$149/, /CleanPro/, /FixIt/]

function expectNoDemoText() {
  for (const pattern of DEMO_TEXT) {
    expect(screen.queryByText(pattern)).toBeNull()
  }
  expect(screen.queryByText('9:41')).toBeNull()
}

it('validates the bare-array contract and rejects malformed payloads', () => {
  expect(parseNotifications([fixture()])).toHaveLength(1)

  const malformed: unknown[] = [
    { error: 'not an array entry' },
    7,
    'nope',
    null,
    [],
  ]
  for (const entry of malformed) {
    expect(() => parseNotifications([entry])).toThrow(TypeError)
  }
  expect(() => parseNotifications([fixture({ id: '' })])).toThrow(TypeError)
  expect(() => parseNotifications([fixture({ title: undefined as unknown as string })])).toThrow(TypeError)
  expect(() => parseNotifications([fixture({ read: 'no' as unknown as boolean })])).toThrow(TypeError)
  expect(() => parseNotifications([fixture({ createdAt: undefined as unknown as string })])).toThrow(TypeError)
  expect(() => parseNotifications({ error: 'object instead of array' })).toThrow(TypeError)
})

it('renders actual server notifications without demo fixtures', async () => {
  mockedGet.mockResolvedValue({ data: [fixture()] })
  renderActivity()
  expect(await screen.findByText('Contract approved')).toBeTruthy()
  expect(screen.getByText('Your electrical repair contract was approved.')).toBeTruthy()
  expect(screen.getByText(/2026|Nov/)).toBeTruthy()
  expectNoDemoText()
})

it('shows an honest empty state for a real zero-notification account', async () => {
  mockedGet.mockResolvedValue({ data: [] })
  renderActivity()
  expect(await screen.findByText('No notifications yet.')).toBeTruthy()
  expectNoDemoText()
})

it('shows a loading state instead of a fake empty list while pending', () => {
  mockedGet.mockReturnValue(new Promise(() => {}))
  renderActivity()
  expect(screen.getByRole('status')).toHaveTextContent('Loading your notifications…')
  expect(screen.queryByText('No notifications yet.')).toBeNull()
  expectNoDemoText()
})

it('offers Retry on a 500 and recovers with real data', async () => {
  mockedGet
    .mockRejectedValueOnce({ response: { status: 500, data: { error: 'boom' } } })
    .mockResolvedValueOnce({ data: [fixture()] })
  renderActivity()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load your notifications. Please try again.',
  )
  expect(screen.queryByText('No notifications yet.')).toBeNull()
  expectNoDemoText()

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('Contract approved')).toBeTruthy()
  expect(mockedGet).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).toBeNull()
})

it('offers sign-in on a 401 instead of pretending zero notifications', async () => {
  mockedGet.mockRejectedValue({ response: { status: 401 } })
  renderActivity()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your session has expired. Please sign in again.',
  )
  const signIn = screen.getByRole('link', { name: 'Sign in' })
  expect(signIn.getAttribute('href')).toBe('/auth/login')
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  expectNoDemoText()
})

it('treats a malformed 200 payload as an error, never as a fake empty list', async () => {
  mockedGet.mockResolvedValue({ data: { error: 'unexpected object' } })
  renderActivity()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load your notifications. Please try again.',
  )
  expect(screen.queryByText('No notifications yet.')).toBeNull()

  mockedGet.mockResolvedValue({ data: [{ id: 'n1' }] })
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load your notifications. Please try again.',
  )
  expect(screen.queryByText('No notifications yet.')).toBeNull()
  expectNoDemoText()
})

it('opens a new request from its notice, and counts the notices as seen', async () => {
  mockedGet.mockResolvedValue({ data: [
    fixture({ id: 'n1', title: 'New request', link: '/business/w1/messages?order=o1' }),
    fixture({ id: 'n2', title: 'Old notice', link: '/dashboard', read: true }),
    fixture({ id: 'n3', title: 'New quote', link: '/orders/o2/quotes', read: true }),
  ] })
  renderActivity()
  expect(await screen.findByRole('link', { name: /New request/ })).toHaveAttribute('href', '/business/w1/messages?order=o1')
  expect(screen.getByRole('link', { name: /New quote/ })).toHaveAttribute('href', '/orders/o2')
  expect(screen.getAllByRole('link')).toHaveLength(2)
  expect(screen.getAllByText('New')).toHaveLength(1)
  expect(api.put).toHaveBeenCalledWith('/notifications/read-all')
})

it('writes its dates in English like the page, whatever language is chosen', async () => {
  useUiStore.setState({ language: 'fa' })
  mockedGet.mockResolvedValue({ data: [fixture()] })
  renderActivity()
  expect(await screen.findByText(speak('en').dateTime(new Date('2026-11-04T10:00:00.000Z')))).toBeInTheDocument()
  useUiStore.setState({ language: 'en' })
})
