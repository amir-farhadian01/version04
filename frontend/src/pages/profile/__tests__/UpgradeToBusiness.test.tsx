import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UpgradeToBusiness from '../UpgradeToBusiness.js'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
const refreshUser = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('../../../lib/api.js', () => ({ default: api }))
vi.mock('../../../store/authStore.js', () => ({ useAuthStore: (pick: (state: unknown) => unknown) => pick({ refreshUser }) }))

let workspaces: unknown[] = []
let companies: unknown[] = []
let packages: unknown[] = []
const open = () => render(<MemoryRouter><UpgradeToBusiness /></MemoryRouter>)

beforeEach(() => {
  vi.clearAllMocks()
  workspaces = []
  companies = []
  packages = []
  api.get.mockImplementation(async (url: string) => {
    if (url === '/workspaces/me') return { data: workspaces }
    if (url === '/places/find') return { data: { lat: 43.65, lng: -79.46, label: 'M6P, Toronto' } }
    if (url.endsWith('/service-packages')) return { data: packages }
    return { data: { companies } }
  })
})

describe('UpgradeToBusiness', () => {
  it('creates a business with a place, then shows what is left', async () => {
    api.post.mockImplementation(async () => { workspaces = [{ id: 'w1', name: 'Clean Co', isOwner: true }]; return { data: {} } })
    open()
    fireEvent.change(await screen.findByLabelText('Name of your business'), { target: { value: ' Clean Co ' } })
    fireEvent.change(screen.getByLabelText('Where do you work?'), { target: { value: 'M6P 1A1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Find' }))
    expect(await screen.findByText('M6P, Toronto')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Create my business' }))
    expect(await screen.findByRole('link', { name: /Get verified/ })).toHaveAttribute('href', '/profile/kyc')
    expect(screen.getByRole('link', { name: /Services and prices/ })).toHaveAttribute('href', '/business/w1/packages')
    expect(api.post).toHaveBeenCalledWith('/companies', { name: 'Clean Co', type: 'solo', phone: null, about: null, location: { lat: 43.65, lng: -79.46 } })
    expect(refreshUser).toHaveBeenCalled()
  })
  it('asks for a name and a place before it saves', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Create my business' }))
    expect(await screen.findByText('Enter the name of your business.')).toBeInTheDocument()
    expect(screen.getByText(/Choose where you work/)).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })
  it('shows somebody who works in a business that one first, and lets them start their own', async () => {
    workspaces = [{ id: 'w9', name: 'Employer', isOwner: false, role: 'staff' }]
    open()
    expect(await screen.findByRole('link', { name: 'Open Employer' })).toHaveAttribute('href', '/business/w9')
    expect(screen.queryByLabelText('Name of your business')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start your own business' }))
    expect(screen.getByLabelText('Name of your business')).toBeInTheDocument()
  })
  it.each([['booking', false], ['direct_booking', true]])('counts a service saved as %s: %s', async (bookingMode, counts) => {
    workspaces = [{ id: 'w1', name: 'Clean Co', isOwner: true }]
    companies = [{ companyId: 'w1', kycStatus: 'verified', submission: null }]
    packages = [{ bookingMode, serviceCatalog: { lockedBookingMode: null } }]
    open()
    await screen.findByText('Verified.')
    expect(screen.queryAllByText('Customers can book the services you have added.')).toHaveLength(counts ? 1 : 0)
  })
  it('shows why documents were sent back', async () => {
    workspaces = [{ id: 'w1', name: 'Clean Co', isOwner: true }]
    companies = [{ companyId: 'w1', kycStatus: 'pending', submission: { status: 'resubmit_requested', reviewNote: 'Too dark.' } }]
    open()
    await waitFor(() => expect(screen.getByText(/Too dark\./)).toBeInTheDocument())
  })
})
