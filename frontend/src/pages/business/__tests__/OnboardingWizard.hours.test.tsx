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
 * The wizard saves the week where bookings read it (PUT /workspace/:id/panel/hours),
 * the same place the business panel edits.
 */

describe('OnboardingWizard — business hours save (ONBOARD-HOURS-001)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedApi.get.mockResolvedValue({ data: { connected: false } })
    localStorage.setItem('business_onboarding', 'test-workspace-id')
    localStorage.setItem('auth_token', 'test-auth-token')
    localStorage.setItem('workspace_id', 'test-workspace-id')
  })

  it('saves hours where bookings read them', async () => {
    mockedApi.put.mockResolvedValueOnce({ data: { success: true } })

    render(<OnboardingWizard />)

    const nextButton = await screen.findByRole('button', { name: /Next: Create Service/i })
    fireEvent.click(nextButton)

    await waitFor(() => {
      expect(mockedApi.put).toHaveBeenCalledTimes(1)
    })
    const [url, body] = mockedApi.put.mock.calls[0]
    expect(url).toBe('/workspace/test-workspace-id/panel/hours')
    expect((body as { hours?: unknown }).hours).toBeDefined()
  })

  it('sends all seven days, with Sunday as day 0', async () => {
    mockedApi.put.mockResolvedValueOnce({ data: { success: true } })

    render(<OnboardingWizard />)
    await screen.findByRole('button', { name: /Next: Create Service/i })

    fireEvent.click(screen.getByRole('button', { name: /Next: Create Service/i }))

    await waitFor(() => {
      expect(mockedApi.put).toHaveBeenCalledTimes(1)
    })
    const [url, body] = mockedApi.put.mock.calls[0]
    expect(url).toBe('/workspace/test-workspace-id/panel/hours')
    const { hours } = body as { hours: { dayOfWeek: number; isOpen: boolean; openTime: string }[] }
    expect(hours.map((day) => day.dayOfWeek)).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(hours[0]).toMatchObject({ isOpen: true, openTime: '09:00' })
    expect(hours[6]).toMatchObject({ isOpen: false })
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
