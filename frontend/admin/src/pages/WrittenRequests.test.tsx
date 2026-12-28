// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import api from '../lib/api'
import WrittenRequests from './WrittenRequests'

vi.mock('../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn() }, getApiError: (_: unknown, words: string) => words }))
afterEach(() => { cleanup(); vi.resetAllMocks() })

const request = {
  id: 'o1', description: 'شیر آبم چکه می‌کند', photos: ['/uploads/a.jpg'], job: 'plumber', address: '1 Yonge St', placeKnown: false,
  scheduleFlexibility: 'this_week', scheduledAt: null, submittedAt: '2026-12-28T17:00:00Z', askedBefore: ['Old Pipes'], forBusiness: { text: 'شیر آبم چکه می‌کند، پلاک ۱۲', area: '' }, customer: { name: 'Sam', email: 'sam@example.com', phone: null },
}
const business = { packageId: 'p1', packageName: 'Tap repair', price: 90, currency: 'CAD', service: 'Plumbing', business: 'Prime', distanceKm: null }

it('shows a waiting request and connects it to a business', async () => {
  let waiting = [request]
  vi.mocked(api.get).mockImplementation(async (url: string) => ({ data: { data: url.endsWith('/businesses') ? [business] : waiting } }))
  vi.mocked(api.post).mockImplementation(async () => { waiting = []; return { data: {} } })
  render(<WrittenRequests />)
  expect(await screen.findByText(request.description)).toBeTruthy()
  expect(screen.getByText('This week')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Find a business' }))
  expect(await screen.findByText(/The place was not found/)).toBeTruthy()
  expect(screen.getByText(/Old Pipes/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText(/What the business reads/), { target: { value: 'شیر آبم چکه می‌کند' } })
  fireEvent.change(screen.getByLabelText(/^Area/), { target: { value: 'Richmond Hill' } })
  fireEvent.click(await screen.findByRole('button', { name: 'Connect to Prime, Tap repair' }))
  expect(await screen.findByText('No request is waiting.')).toBeTruthy()
  expect(api.post).toHaveBeenCalledWith('/admin/written-requests/o1/connect', { packageId: 'p1', text: 'شیر آبم چکه می‌کند', area: 'Richmond Hill' })
})

it('says when a request could not be connected', async () => {
  vi.mocked(api.get).mockImplementation(async (url: string) => ({ data: { data: url.endsWith('/businesses') ? [business] : [request] } }))
  vi.mocked(api.post).mockRejectedValue(new Error('409'))
  render(<WrittenRequests />)
  fireEvent.click(await screen.findByRole('button', { name: 'Find a business' }))
  fireEvent.click(await screen.findByRole('button', { name: /Connect to Prime/ }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Could not connect the request')
  expect(screen.getByRole('button', { name: /Connect to Prime/ })).toHaveProperty('disabled', false)
})
