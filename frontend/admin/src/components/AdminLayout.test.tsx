// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { useAuthStore } from '../store/authStore'
import { AdminLayout } from './AdminLayout'

afterEach(cleanup)

const open = (role: string) => {
  useAuthStore.setState({ user: { id: 'u', email: 'x@example.invalid', roles: [role] } as never })
  return render(<MemoryRouter><AdminLayout /></MemoryRouter>)
}

it.each(['support', 'finance'])('does not offer %s the pages the server refuses', (role) => {
  open(role)
  expect(screen.queryByRole('link', { name: 'Explorer posts' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Requests to connect' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Users' })).toBeTruthy()
})

it('offers them to the owner', () => {
  open('owner')
  expect(screen.getByRole('link', { name: 'Explorer posts' })).toBeTruthy()
})
