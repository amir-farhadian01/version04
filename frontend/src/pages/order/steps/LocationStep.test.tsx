import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import LocationStep from './LocationStep.js'

const get = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/api.js', () => ({ default: { get } }))

const saved = { street: '10 Yonge St', city: 'Richmond Hill', province: 'ON', postalCode: 'L4C 1A1' }
const onUpdate = vi.fn()
const onNext = vi.fn()
const show = (address?: string) => render(
  <LocationStep draft={{ step: 3, address, updatedAt: '2026-12-01T00:00:00.000Z' }} onUpdate={onUpdate} onNext={onNext} onBack={() => {}} />,
)

beforeEach(() => {
  vi.clearAllMocks()
  get.mockResolvedValue({ data: { items: [{ ...saved, street: '1 Other Rd' }, { ...saved, isDefault: true }] } })
})

it('fills in the saved default address, and takes a time in one tap', async () => {
  show()
  await waitFor(() => expect(screen.getByLabelText(/Service address/)).toHaveValue('10 Yonge St, Richmond Hill, ON, L4C 1A1'))
  const quick = screen.getAllByRole('button', { pressed: false })[0]
  fireEvent.click(quick)
  expect(quick).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(onNext).toHaveBeenCalled()
})

it('keeps the address of the draft', () => {
  show('5 Draft Ave, Richmond Hill')
  expect(get).not.toHaveBeenCalled()
  expect(screen.getByLabelText(/Service address/)).toHaveValue('5 Draft Ave, Richmond Hill')
})
