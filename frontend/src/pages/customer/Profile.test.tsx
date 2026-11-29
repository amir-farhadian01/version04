import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import Profile from './Profile.js'
import api from '../../lib/api.js'

const mockedGet = vi.mocked(api.get)

vi.mock('../../lib/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

const auth = {
  user: { id: 'u1', displayName: 'Amir Test', email: 'amir@example.com', roles: ['customer'] },
  refreshUser: vi.fn(),
  logout: vi.fn(),
}

vi.mock('../../store/authStore.js', () => ({ useAuthStore: () => auth }))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

function renderProfile() {
  return render(
    <MemoryRouter initialEntries={['/app/profile']}>
      <Profile />
    </MemoryRouter>,
  )
}

it('routes the two established menu destinations as real links', () => {
  renderProfile()
  const notifications = screen.getByRole('link', { name: 'Notifications' })
  expect(notifications.getAttribute('href')).toBe('/app/activity')
  const help = screen.getByRole('link', { name: 'Help & Support' })
  expect(help.getAttribute('href')).toBe('/contact')
})

it('marks the four unsupported actions as explicitly pending, not silent no-ops', () => {
  renderProfile()
  for (const title of ['My Appointments', 'Saved Businesses', 'Payments & Wallet', 'Settings']) {
    const row = screen.getByRole('button', { name: new RegExp(title) })
    expect(row.getAttribute('aria-disabled')).toBe('true')
    expect(row.textContent).toContain('Coming soon')
  }
})

it('never renders a fabricated notification badge', () => {
  renderProfile()
  expect(screen.queryByText('3')).toBeNull()
})

it('explains honestly when a pending control is activated', () => {
  renderProfile()
  fireEvent.click(screen.getByRole('button', { name: /Payments & Wallet/ }))
  expect(screen.getByText(/Payments & Wallet is not available yet/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Saved Businesses/ }))
  expect(screen.getByText(/Saved Businesses is not available yet/)).toBeTruthy()
})

it('keeps pending rows keyboard focusable', () => {
  renderProfile()
  const settings = screen.getByRole('button', { name: /Settings/ })
  settings.focus()
  expect(document.activeElement).toBe(settings)
})

it('preserves the working in-page actions (addresses, cars, clear cache)', async () => {
  mockedGet.mockResolvedValue({ data: { items: [] } })
  renderProfile()
  expect(screen.getByRole('button', { name: 'My Addresses' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'My Cars' })).toBeTruthy()
  const clearCache = screen.getByRole('button', { name: 'Clear Cache' })
  expect(clearCache.getAttribute('aria-disabled')).toBeNull()
  fireEvent.click(clearCache)
  expect(screen.getByText('Are you sure you want to clear the app cache?')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'My Addresses' }))
  expect(await screen.findByText('No addresses yet')).toBeTruthy()
  expect(mockedGet).toHaveBeenCalledWith('/user-addresses')
})
