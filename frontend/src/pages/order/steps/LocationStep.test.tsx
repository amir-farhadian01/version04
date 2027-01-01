import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAuthStore } from '../../../store/authStore.js'
import LocationStep, { quickTimes } from './LocationStep.js'

const saved = { street: '10 Yonge St', city: 'Richmond Hill', province: 'ON', postalCode: 'L4C 1A1' }
const answer = { ok: true, json: async () => ({ items: [{ ...saved, street: '1 Other Rd' }, { ...saved, isDefault: true }] }) }
const get = vi.fn()
const onNext = vi.fn()
const show = (address?: string) => render(
  <LocationStep draft={{ step: 3, address, updatedAt: '2026-12-01T00:00:00.000Z' }} onUpdate={() => {}} onNext={onNext} onBack={() => {}} />,
)
const field = () => screen.getByLabelText(/Service address/)

beforeEach(() => {
  vi.clearAllMocks()
  get.mockResolvedValue(answer)
  vi.stubGlobal('fetch', get)
  useAuthStore.setState({ token: 't' })
})
afterEach(() => { vi.unstubAllGlobals(); useAuthStore.setState({ token: null }) })

it('fills in the saved default address, and takes a time in one tap', async () => {
  show()
  await waitFor(() => expect(field()).toHaveValue('10 Yonge St, Richmond Hill, ON, L4C 1A1'))
  const quick = screen.getAllByRole('button', { pressed: false })[0]
  fireEvent.click(quick)
  expect(quick).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(onNext).toHaveBeenCalled()
})

it('keeps the address of the draft', () => {
  show('5 Draft Ave, Richmond Hill')
  expect(get).not.toHaveBeenCalled()
  expect(field()).toHaveValue('5 Draft Ave, Richmond Hill')
})

it('asks for nothing for a guest', () => {
  useAuthStore.setState({ token: null })
  show()
  expect(get).not.toHaveBeenCalled()
})

it('keeps what was typed, or cleared, before the answer came', async () => {
  let send: (value: unknown) => void = () => {}
  get.mockReturnValue(new Promise((resolve) => { send = resolve }))
  show()
  fireEvent.change(field(), { target: { value: '7' } })
  fireEvent.change(field(), { target: { value: '' } })
  await act(async () => { send(answer) })
  expect(field()).toHaveValue('')
})

it('offers the next calendar days, also around a clock change', () => {
  // 23:30 on 13 March 2027 in Toronto, the night before the clocks move forward.
  expect(quickTimes(new Date('2027-03-14T04:30:00Z'))).toEqual(['2027-03-14T10:00', '2027-03-14T15:00', '2027-03-15T10:00'])
  // 00:30 on 7 November 2027, the night the clocks move back.
  expect(quickTimes(new Date('2027-11-07T04:30:00Z'))).toEqual(['2027-11-08T10:00', '2027-11-08T15:00', '2027-11-09T10:00'])
})
