import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NHInput } from './NHInput'
import CreatePostModal from '../social/CreatePostModal'
import Profile from '../../pages/customer/Profile'
import api from '../../lib/api'

vi.mock('../../services/socialFeedApi', () => ({ useCreatePost: () => ({ isPending: false, mutateAsync: vi.fn() }) }))
vi.mock('../../store/authStore', () => ({ useAuthStore: () => ({ user: { id: 'u1', displayName: 'Amir', email: 'amir@example.com', roles: ['customer'] }, refreshUser: vi.fn(), logout: vi.fn() }) }))
vi.mock('../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

afterEach(() => {
  cleanup()
  vi.mocked(api.get).mockReset()
  document.getElementById('neighborly-dialog-overlay-root')?.replaceChildren()
})

describe('form accessibility semantics', () => {
  it('connects NHInput errors without overriding existing descriptions', () => {
    render(<NHInput id="email" label="Email" error="Enter a valid email." aria-describedby="email-help" />)
    const input = screen.getByLabelText('Email')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', 'email-help email-error')
    expect(document.getElementById('email-error')).toHaveTextContent('Enter a valid email.')
  })

  it('connects Create Post category validation to its error summary', () => {
    render(<CreatePostModal onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Publish Post' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please select a category')
    expect(screen.getByRole('button', { name: /Category/ })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: /Category/ })).toHaveAttribute('aria-describedby', 'create-post-category-error')
  })

  it('provides Profile field errors and a summary for an invalid address', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { items: [] } })
    render(<MemoryRouter><Profile /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'My Addresses' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add Address' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please correct the highlighted fields')
    expect(screen.getByLabelText('Street Address')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Street Address')).toHaveAttribute('aria-describedby', 'address-street-error')
  })
})
