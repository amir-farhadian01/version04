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

vi.mock('../../store/authStore.js', () => ({ useAuthStore: () => auth, AUTH_STORAGE_KEY: 'neighborly-auth' }))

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

it('leads to the orders and shows no menu item that does nothing yet', () => {
  renderProfile()
  expect(screen.getByRole('link', { name: 'My Orders' }).getAttribute('href')).toBe('/app/orders')
  expect(screen.queryByText('Coming soon')).toBeNull()
})

it('never renders a fabricated notification badge', () => {
  renderProfile()
  expect(screen.queryByText('3')).toBeNull()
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

it('clears the cache without touching the session, the look or an unsent request', () => {
  const keep = { 'neighborly-auth': 'a', 'neighborly-ui': 'b', orderDraft: 'c' }
  Object.entries({ ...keep, other: 'x' }).forEach(([key, value]) => localStorage.setItem(key, value))
  renderProfile()
  fireEvent.click(screen.getByRole('button', { name: 'Clear Cache' }))
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  expect({ ...localStorage }).toEqual(keep)
  localStorage.clear()
})

it('offers to change the password only to people who have one', () => {
  renderProfile()
  expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull()
  cleanup()
  Object.assign(auth.user, { hasPassword: true })
  renderProfile()
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(screen.getByRole('dialog', { name: 'Change password' })).toBeInTheDocument()
})

it('keeps the car form open with what was typed when saving fails', async () => {
  mockedGet.mockResolvedValue({ data: { items: [] } })
  vi.mocked(api.post).mockRejectedValue({ response: { data: { error: 'Failed to create car' } } })
  renderProfile()
  fireEvent.click(screen.getByRole('button', { name: 'My Cars' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Add Car' }))
  for (const [label, value] of [['Label', 'Mine'], ['Make', 'Honda'], ['Model', 'Civic'], ['Year', 'old']]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect(screen.getByText('Enter the year with 4 digits, such as 2020.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2020' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect(await screen.findByText('Failed to create car')).toBeInTheDocument()
  expect(screen.getByLabelText('Make')).toHaveValue('Honda')
})
