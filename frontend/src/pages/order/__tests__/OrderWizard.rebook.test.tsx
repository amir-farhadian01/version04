import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import { loadDraft, saveDraftLocally } from '../../../services/orderDraft.js'
import { useAuthStore } from '../../../store/authStore.js'
import OrderWizard from '../OrderWizard.js'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../../lib/api.js', () => ({ default: { get, post } }))

const schema = { fields: [
  { id: 'size', label: 'Size', type: 'select', options: [{ value: 's', label: 'Small' }, { value: 'l', label: 'Large' }], required: true },
  { id: 'rooms', label: 'Rooms', type: 'number', required: true },
  { id: 'extras', label: 'Extras', type: 'multiselect', options: [{ value: 'w', label: 'Windows' }], required: true },
  { id: 'front', label: 'Front', type: 'photo' },
  { id: 'back', label: 'Back', type: 'photo' },
] }
const photo = { url: '/uploads/back.png', fileName: 'back.png', mimeType: 'image/png', sizeBytes: 5, fieldId: 'back' }
const rebooking = {
  originalOrderId: 'order-1', serviceCatalogId: 'service-1', serviceName: 'Cleaning', description: 'Clean the whole apartment again.',
  address: '1 Sample St, Toronto', answers: { size: 'l', rooms: 3, extras: ['w'] }, photos: [photo],
  business: { name: 'Quick Fix', askedFirst: true, package: { name: 'Fast', price: 95, currency: 'CAD' } },
  lowestPrice: { price: 80, currency: 'CAD' },
}

function open(data: unknown = rebooking) {
  get.mockImplementation(async (url: string) => {
    if (url === '/orders/order-1/rebooking') { if (data instanceof Error) throw data; return { data } }
    return { data: { schema } }
  })
  post.mockImplementation(async (url: string) => ({ data: url.endsWith('/reorder') ? { data: { id: 'order-2' } } : { id: 'order-2', status: 'matched' } }))
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/order/new?rebook=order-1']}>
        <Routes>
          <Route path="/order/new" element={<OrderWizard />} />
          <Route path="/app/orders/:id" element={<div>ORDER_PAGE</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  useAuthStore.setState({ token: 'test-token' } as never)
})

it('starts from the earlier order, asks for a new time and sends the request with the price of today', async () => {
  saveDraftLocally({ step: 3, serviceId: 'other-service', description: 'Another request', updatedAt: new Date().toISOString() })
  open()
  expect(await screen.findByLabelText(/Size/)).toHaveValue('l')
  expect(screen.getByLabelText(/Rooms/)).toHaveValue(3)
  expect(screen.getByText(/Extras: Windows/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Description/)).toHaveValue(rebooking.description)
  await click('Continue')
  expect(screen.getByLabelText(/Service address/)).toHaveValue(rebooking.address)
  await click('Continue')
  expect(screen.getByText('Choose a date and time.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText(/Preferred date/), { target: { value: '2036-01-08T12:00' } })
  await click('Continue')
  expect(screen.getByText('Price today: Fast: $95.00')).toBeInTheDocument()
  expect(screen.getByText(/Quick Fix is asked first/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Budget/)).toHaveValue(null)
  expect(post).not.toHaveBeenCalled()

  await click('Send order')
  expect(await screen.findByText('ORDER_PAGE', undefined, { timeout: 3000 })).toBeInTheDocument()
  expect(post.mock.calls).toEqual([
    ['/orders/order-1/reorder', {}],
    ['/orders/draft/order-2/submit', {
      description: rebooking.description, address: rebooking.address, urgency: 'standard',
      scheduleFlexibility: 'specific', scheduledAt: '2036-01-08T17:00:00.000Z',
      answers: { size: 'l', rooms: '3', extras: ['w'] }, photos: [photo],
    }],
  ])
  // The unfinished request for another service is still there.
  expect(loadDraft()).toMatchObject({ serviceId: 'other-service', description: 'Another request' })
})

it('sends the same draft again when the answer was lost', async () => {
  open()
  await screen.findByLabelText(/Size/)
  await click('Continue')
  fireEvent.change(screen.getByLabelText(/Preferred date/), { target: { value: '2036-01-08T12:00' } })
  await click('Continue')
  post.mockResolvedValueOnce({ data: { data: { id: 'order-2' } } }).mockRejectedValueOnce(new Error('Network Error'))
  await click('Send order')
  expect(await screen.findByText('Your order was not sent. Try again.')).toBeInTheDocument()
  post.mockRejectedValueOnce(Object.assign(new Error('409'), { response: { status: 409, data: { order: { id: 'order-2' } } } }))
  await click('Send order')
  expect(await screen.findByText('ORDER_PAGE', undefined, { timeout: 3000 })).toBeInTheDocument()
  expect(post.mock.calls.map(([url]) => url)).toEqual(['/orders/order-1/reorder', '/orders/draft/order-2/submit', '/orders/draft/order-2/submit'])
})

it('drops the earlier place on the map with another address', async () => {
  open()
  await screen.findByLabelText(/Size/)
  await click('Continue')
  fireEvent.change(screen.getByLabelText(/Service address/), { target: { value: '2 Other St, Toronto' } })
  fireEvent.change(screen.getByLabelText(/Preferred date/), { target: { value: '2036-01-08T12:00' } })
  await click('Continue')
  await click('Send order')
  await waitFor(() => expect(post).toHaveBeenLastCalledWith('/orders/draft/order-2/submit',
    expect.objectContaining({ address: '2 Other St, Toronto', locationLat: null, locationLng: null })))
})

it.each([
  [{ business: { name: 'Quick Fix', askedFirst: false, package: null } }, 'Price today: From $80.00', /Quick Fix can no longer be booked/],
  [{ business: { ...rebooking.business, askedFirst: false } }, 'Price today: Fast: $95.00', /Quick Fix can be one of them/],
  [{ business: null }, 'Price today: From $80.00', /goes to the businesses that offer this service/],
])('says who gets the request and what it costs: %#', async (over, price, text) => {
  open({ ...rebooking, ...over })
  expect(await screen.findByText(price)).toBeInTheDocument()
  expect(screen.getByText(text)).toBeInTheDocument()
})

it.each([
  ['SERVICE_UNAVAILABLE', 'This service cannot be booked right now.'],
  ['ORDER_NOT_FINISHED', 'This order is not finished yet.'],
])('says why an order cannot be booked again: %s', async (code, text) => {
  open(Object.assign(new Error('409'), { response: { data: { code, error: 'Text of the server.' } } }))
  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  expect(screen.getByRole('link', { name: 'Choose a service' })).toBeInTheDocument()
})
