import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KycVerification from '../KycVerification.js'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../../lib/api', () => ({ default: api }))
vi.mock('../../../lib/api.js', () => ({ default: api }))

let review = 'none'
let identity: string | null = null
let own = true
beforeEach(() => {
  vi.clearAllMocks()
  own = true
  api.post.mockResolvedValue({ data: {} })
  api.get.mockImplementation(async (url: string) => ({ data: {
    '/kyc/v2/level1/me': { emailVerified: true, phoneVerified: true, complete: true },
    '/kyc/v2/business/schema/active': { version: 1, schema: { title: 'x', fields: [] } },
    '/workspaces/me': own ? [{ id: 'w1', name: 'Clean Co', isOwner: true }] : [],
    '/kyc/business/status': { companies: [{ companyId: 'w1', kycStatus: 'pending', submission: { status: review } }] },
    '/kyc/v2/level2/me': { submission: identity ? { status: identity } : null },
  }[url] }))
})
const open = () => render(<MemoryRouter><KycVerification /></MemoryRouter>)

describe('KycVerification', () => {
  it.each([['draft', 'submit'], ['rejected', 'resubmit'], ['resubmit_requested', 'resubmit']])('sends the own business after %s with %s', async (status, route) => {
    identity = 'approved'; review = status
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Submit Level 3' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(`/kyc/v2/business/${route}`, { companyId: 'w1', answers: {}, uploads: [] }))
    expect(screen.queryByText('Business workspace ID')).not.toBeInTheDocument()
  })
  it('asks for the business only after the person is approved', async () => {
    identity = 'pending'; review = 'none'
    open()
    expect(await screen.findByText(/once level 2 is approved/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Submit Level 2' })).not.toBeInTheDocument()
  })
  it('points to the page that creates a business', async () => {
    identity = 'approved'; own = false
    open()
    expect(await screen.findByRole('link', { name: 'create your business' })).toHaveAttribute('href', '/profile/upgrade')
  })
})
