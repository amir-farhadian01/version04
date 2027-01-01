import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { RequireAuth } from './RequireAuth'

vi.mock('../lib/api', () => ({ default: { get: vi.fn() } }))

const open = (role: string) => {
  if (role === 'down') vi.mocked(api.get).mockRejectedValue(new Error('down'))
  else vi.mocked(api.get).mockResolvedValue({ data: [{ id: 'w2', name: 'Second', role, isOwner: false }] })
  useAuthStore.setState({ token: 't', user: { id: `u-${role}`, email: 'e@example.invalid', firstName: 'E', lastName: 'M', roles: ['customer'], companyId: null } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/business/w2']}>
        <Routes>
          <Route path="/" element={<p>home</p>} />
          <Route path="/business/:workspaceId" element={<RequireAuth orBusiness roles={['provider']}><p>panel</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

it('lets an employee of another business in, although the account names none', async () => {
  open('staff')
  expect(await screen.findByText('panel')).toBeInTheDocument()
})

it('sends a client of a business home', async () => {
  open('client')
  expect(await screen.findByText('home')).toBeInTheDocument()
})

it('offers to try again when the list could not be read, instead of sending home', async () => {
  open('down')
  expect(await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 })).toBeInTheDocument()
})

it('keeps the open page when only a later reload of the list fails', async () => {
  const client = open('member')
  expect(await screen.findByText('panel')).toBeInTheDocument()
  vi.mocked(api.get).mockRejectedValue(new Error('down'))
  await client.refetchQueries()
  await new Promise((done) => setTimeout(done, 1500))
  expect(screen.getByText('panel')).toBeInTheDocument()
})
