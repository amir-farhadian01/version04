import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Profile from './Profile'
import api from '../../lib/api'

const mockedGet = vi.mocked(api.get)

vi.mock('../../lib/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

vi.mock('../../store/authStore', () => ({
  AUTH_STORAGE_KEY: 'neighborly-auth',
  useAuthStore: () => ({
    user: { id: 'u1', displayName: 'Amir Test', email: 'amir@example.com', roles: ['customer'] },
    refreshUser: vi.fn(),
    logout: vi.fn(),
  }),
}))

function renderProfile() {
  return render(<MemoryRouter initialEntries={['/app/profile']}><Profile /></MemoryRouter>)
}

async function expectEscapeRestores(trigger: HTMLElement, dialogName: string) {
  expect(await screen.findByRole('dialog', { name: dialogName })).toBeInTheDocument()
  fireEvent.keyDown(document, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: dialogName })).not.toBeInTheDocument())
  expect(trigger).toHaveFocus()
}

afterEach(() => {
  mockedGet.mockReset()
  document.getElementById('neighborly-dialog-overlay-root')?.replaceChildren()
})

describe('Profile dialogs', () => {
  it('opens Edit Profile and restores the actual trigger after Escape', async () => {
    renderProfile()
    const trigger = screen.getByRole('button', { name: 'Edit' })
    fireEvent.click(trigger)
    await expectEscapeRestores(trigger, 'Edit Profile')
  })

  it('does not offer to share a profile, because its link opens nothing on the web', () => {
    renderProfile()
    expect(screen.getByRole('link', { name: 'My posts' })).toHaveAttribute('href', '/profile/posts')
    expect(screen.queryByRole('button', { name: /Share/ })).not.toBeInTheDocument()
  })

  it('opens Add Address and restores the actual trigger after Escape', async () => {
    mockedGet.mockResolvedValue({ data: { items: [] } })
    renderProfile()
    fireEvent.click(screen.getByRole('button', { name: 'My addresses' }))
    const trigger = await screen.findByRole('button', { name: 'Add Address' })
    fireEvent.click(trigger)
    await expectEscapeRestores(trigger, 'Add Address')
  })

  it('opens Add Car and restores the actual trigger after Escape', async () => {
    mockedGet.mockResolvedValue({ data: { items: [] } })
    renderProfile()
    fireEvent.click(screen.getByRole('button', { name: 'My cars' }))
    const trigger = await screen.findByRole('button', { name: 'Add Car' })
    fireEvent.click(trigger)
    await expectEscapeRestores(trigger, 'Add Car')
  })

  it('opens Clear Cache and restores the actual trigger after Escape', async () => {
    renderProfile()
    const trigger = screen.getByRole('button', { name: 'Clear Cache' })
    fireEvent.click(trigger)
    await expectEscapeRestores(trigger, 'Clear Cache')
  })

  it('keeps Confirm Delete open on backdrop click and restores its trigger after Escape', async () => {
    mockedGet.mockResolvedValue({ data: { items: [{ id: 'address-1', label: 'Home', street: '1 Main', city: 'Toronto', province: 'ON', postalCode: 'A1A 1A1', isDefault: true }] } })
    renderProfile()
    fireEvent.click(screen.getByRole('button', { name: 'My addresses' }))
    const trigger = await screen.findByRole('button', { name: 'Delete' })
    fireEvent.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Confirm Delete' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close Confirm Delete' }))
    expect(screen.getByRole('dialog', { name: 'Confirm Delete' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirm Delete' })).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })
})
