import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import UtilityIconsRow from './UtilityIconsRow.js'

const track = vi.fn()
let links: Array<{ id: string; title: string; url: string; category: string; iconUrl: null; description: null; commissionRate: null; isActive: boolean; sortOrder: number }> = []

vi.mock('../../services/homeContentApi.js', () => ({
  useUtilityLinks: () => ({ data: links, isLoading: false }),
  useTrackUtilityClick: () => ({ mutate: track }),
}))

afterEach(() => {
  links = []
  track.mockReset()
  vi.restoreAllMocks()
})

function openBanks() {
  render(<UtilityIconsRow />)
  fireEvent.click(screen.getByRole('button', { name: /Banks$/ }))
}

it.each([
  'javascript:void(0)',
  'https://user:password@example.invalid',
  'https://example.invalid/unsafe path',
  'https:\\example.invalid',
])('does not track or open a legacy unsafe utility URL: %s', (url) => {
  links = [{ id: 'unsafe', title: 'Unsafe link', url, category: 'banks', iconUrl: null, description: null, commissionRate: null, isActive: true, sortOrder: 0 }]
  const open = vi.spyOn(window, 'open')
  openBanks()

  fireEvent.click(screen.getByRole('button', { name: /unsafe link/i }))

  expect(track).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
})

it('tracks and opens a credential-free HTTPS utility URL with noopener protection', () => {
  links = [{ id: 'safe', title: 'Safe link', url: 'https://example.invalid/qa', category: 'banks', iconUrl: null, description: null, commissionRate: null, isActive: true, sortOrder: 0 }]
  const open = vi.spyOn(window, 'open').mockImplementation(() => null)
  openBanks()

  fireEvent.click(screen.getByRole('button', { name: /safe link/i }))

  expect(track).toHaveBeenCalledWith('safe')
  expect(open).toHaveBeenCalledWith('https://example.invalid/qa', '_blank', 'noopener,noreferrer')
})
