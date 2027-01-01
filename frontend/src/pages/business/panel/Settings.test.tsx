import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import api from '../../../lib/api'
import PanelSettings from './Settings'

vi.mock('../../../lib/api', () => ({ default: { get: vi.fn() } }))

const open = (membership: { isOwner: boolean; role: string }) => {
  vi.mocked(api.get).mockResolvedValue({ data: [{ id: 'w1', ...membership }] })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/business/w1/settings']}>
        <Routes><Route path="/business/:workspaceId/settings" element={<PanelSettings />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const links = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'))

it('leads the owner to every setting that exists', async () => {
  open({ isOwner: true, role: 'owner' })
  await screen.findByRole('link', { name: 'Documents' })
  expect(links()).toEqual(['/business/w1', '/business/w1/prices', '/business/w1/details', '/business/w1/staff', '/profile/kyc', '/biz/w1'])
})

it('shows an employee only the doors that open for them', async () => {
  open({ isOwner: false, role: 'staff' })
  await screen.findByRole('link', { name: 'Prices and your share' })
  expect(links()).toEqual(['/business/w1', '/business/w1/prices', '/biz/w1'])
})

it('gives an admin the staff door but not the documents', async () => {
  open({ isOwner: false, role: 'admin' })
  await screen.findByRole('link', { name: 'Prices and your share' })
  expect(links()).toEqual(['/business/w1', '/business/w1/prices', '/business/w1/details', '/business/w1/staff', '/biz/w1'])
})

it('shows a client of a business only its public page', async () => {
  open({ isOwner: false, role: 'client' })
  await vi.waitFor(() => expect(api.get).toHaveBeenCalled())
  await new Promise((done) => setTimeout(done, 20))
  expect(links()).toEqual(['/business/w1', '/biz/w1'])
})
