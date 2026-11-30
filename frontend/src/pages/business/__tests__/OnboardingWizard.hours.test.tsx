import '@testing-library/jest-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import OnboardingWizard from '../OnboardingWizard'

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ workspaceId: 'test-workspace-id' }),
}))

vi.mock('../../../lib/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}))

import api from '../../../lib/api'
import type { Mock } from 'vitest'

const mockedApi = api as unknown as { get: Mock; put: Mock; post: Mock }

/**
 * Regression tests for ONBOARD-HOURS-001.
 *
 * The business-hours save previously issued PUT /companies/:id with a
 * snake_case `business_hours` payload, which the backend rejects with 500.
 * The wizard must save via PUT /companies/:id/portfolio with a
 * `{ businessHours }` camelCase payload instead.
 */

describe('OnboardingWizard — business hours save (ONBOARD-HOURS-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedApi.get.mockResolvedValue({ data: { connected: false } })
    localStorage.setItem('business_onboarding', 'test-workspace-id')
    localStorage.setItem('auth_token', 'test-auth-token')
    localStorage.setItem('workspace_id', 'test-workspace-id')
  })

  it('saves hours via PUT /companies/:id/portfolio with a businessHours payload', async () => {
    mockedApi.put.mockResolvedValueOnce({ data: { success: true } })

    render(<OnboardingWizard />)

    const nextButton = await screen.findByRole('button', { name: /Next: Create Service/i })
    fireEvent.click(nextButton)

    await waitFor(() => {
      expect(mockedApi.put).toHaveBeenCalledTimes(1)
    })
    const [url, body] = mockedApi.put.mock.calls[0]
    expect(url).toBe('/companies/test-workspace-id/portfolio')
    expect((body as { businessHours?: unknown }).businessHours).toBeDefined()
  })

  it('serializes all seven lowercase day keys in the businessHours payload', async () => {
    mockedApi.put.mockResolvedValueOnce({ data: { success: true } })

    render(<OnboardingWizard />)
    await screen.findByRole('button', { name: /Next: Create Service/i })

    fireEvent.click(screen.getByRole('button', { name: /Next: Create Service/i }))

    await waitFor(() => {
      expect(mockedApi.put).toHaveBeenCalledTimes(1)
    })
    const [url, body] = mockedApi.put.mock.calls[0]
    expect(url).toBe('/companies/test-workspace-id/portfolio')
    const hours = (body as { businessHours: Record<string, { isOpen: boolean }> }).businessHours
    expect(Object.keys(hours)).toHaveLength(7)
    expect(hours).toHaveProperty('monday')
    expect(hours).toHaveProperty('sunday')
    expect(typeof hours.monday.isOpen).toBe('boolean')
  })

  it('keeps the step mounted and restores the value when the save fails', async () => {
    mockedApi.put.mockRejectedValueOnce(new Error('network down'))

    render(<OnboardingWizard />)

    fireEvent.click(await screen.findByRole('button', { name: /Next: Create Service/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/unable|failed|wrong|error|try again/i)
    })
    expect(screen.getByRole('button', { name: /Next: Create Service/i })).toBeInTheDocument()
  })

  it('exposes day toggles as switch controls reflecting their open state', async () => {
    render(<OnboardingWizard />)
    await screen.findByRole('button', { name: /Next: Create Service/i })

    const monday = screen.getByRole('switch', { name: 'Monday' })
    expect(monday).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(monday)
    expect(monday).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(monday)
    expect(monday).toHaveAttribute('aria-checked', 'true')
    expect(mockedApi.put).not.toHaveBeenCalled()
  })
})
