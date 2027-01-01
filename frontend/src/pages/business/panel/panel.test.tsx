import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import api from '../../../lib/api'
import { useUiStore } from '../../../store/uiStore.js'
import Calendar from './Calendar'
import Customers from './Customers'
import Home from './Home'
import InvoiceSheet from './InvoiceSheet'
import Invoices from './Invoices'
import NewInvoice from './NewInvoice'
import Prices from './Prices'

vi.mock('../../../lib/api', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

const own = { id: 'c1', from: 'own', name: 'Maryam', phone: '416 555 0142', email: null, address: '1 Main St', note: null }
const booked = { ...own, id: 'u1', from: 'app', name: 'Sam', phone: null, email: 'sam@example.invalid' }
const invoice = {
  id: 'inv-12345678', status: 'DRAFT', customer: null, workspaceCustomer: own, workspace: { name: 'Yonge Plumbing', address: null, phone: null },
  lineItems: [{ description: 'Tap', quantity: 2, unitPrice: 4550 }], subtotal: 9100, tax: 1183, total: 10283, notes: null, createdAt: '2026-12-28T17:00:00.000Z',
}
let answers: Record<string, unknown>

beforeEach(() => {
  vi.clearAllMocks()
  useUiStore.setState({ language: 'en' })
  answers = {
    '/workspace/w1/panel': { data: { name: 'Yonge Plumbing', next: null, unpaid: { count: 1, cents: 10283 }, requests: 2 } },
    '/workspace/w1/panel/customers': { data: { customers: [own, booked], total: 2, canRemove: true } },
    '/workspace/w1/panel/calendar': { data: [] },
    '/workspace/w1/panel/prices': { data: { rate: 0.1, prices: [{ id: 'p1', name: 'Tap repair', description: 'Parts included', minutes: 60, service: 'Plumbing', price: 150, active: true, fee: 15, share: 135 }] } },
    '/workspace/w1/invoices': { data: [invoice], total: 1, pageSize: 20 },
    '/workspace/w1/invoices/inv-12345678': { data: invoice },
  }
  vi.mocked(api.get).mockImplementation(async (url) => {
    if (!(url in answers)) throw new Error(`no answer for ${url}`)
    return { data: answers[url] }
  })
  vi.mocked(api.post).mockResolvedValue({ data: { data: invoice } })
  vi.mocked(api.put).mockResolvedValue({ data: {} })
  vi.mocked(api.delete).mockResolvedValue({ data: {} })
})

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/business/w1${path}`]}>
        <Routes>
          <Route path="/business/:workspaceId" element={<Home />} />
          <Route path="/business/:workspaceId/clients" element={<Customers />} />
          <Route path="/business/:workspaceId/calendar" element={<Calendar />} />
          <Route path="/business/:workspaceId/invoices" element={<Invoices />} />
          <Route path="/business/:workspaceId/invoices/new" element={<NewInvoice />} />
          <Route path="/business/:workspaceId/invoices/:invoiceId" element={<InvoiceSheet />} />
          <Route path="/business/:workspaceId/prices" element={<Prices />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('opens with only the parts of the first version, and what waits', async () => {
  open('')
  const doors = within(await screen.findByRole('navigation')).getAllByRole('link')
  expect(doors.map((door) => door.getAttribute('href'))).toEqual(['messages', 'clients', 'calendar', 'invoices', 'prices', 'settings'].map((part) => `/business/w1/${part}`))
  expect(screen.getByText('1 not paid yet: $102.83')).toBeInTheDocument()
  expect(screen.getByText('2 waiting for your answer')).toBeInTheDocument()
})

it('adds a customer by hand, and changes only those', async () => {
  open('/clients')
  fireEvent.click(await screen.findByRole('button', { name: 'Add a customer' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Write a name.')
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'رضا' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/workspace/w1/panel/customers', { name: 'رضا', phone: '', email: '', address: '', note: '' }))
  expect(await screen.findByRole('button', { name: 'Add a customer' })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Sam/ }))
  expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Maryam/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
  expect(api.delete).not.toHaveBeenCalled()
  fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Remove' }))
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/workspace/w1/panel/customers/c1'))
})

it('says that loading failed instead of showing an empty list', async () => {
  answers = {}
  open('/clients')
  expect(await screen.findByRole('alert')).toHaveTextContent('This did not work.')
  expect(screen.queryByText(/No customers yet/)).toBeNull()
})

it('writes an appointment for the chosen customer and explains a busy time', async () => {
  vi.mocked(api.post).mockRejectedValueOnce({ response: { data: { code: 'TIME_TAKEN' } } })
  open('/calendar?customer=c1')
  expect(await screen.findByLabelText('Customer')).toHaveValue('c1')
  expect(screen.queryByRole('option', { name: 'Sam' })).toBeNull()
  fireEvent.change(screen.getByLabelText('What is the job?'), { target: { value: 'Tap' } })
  fireEvent.change(screen.getByLabelText('Day and time'), { target: { value: '2027-01-05T10:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('You are busy at that time.')
  expect(api.post).toHaveBeenCalledWith('/workspace/w1/panel/appointments', { customerId: 'c1', job: 'Tap', startAt: '2027-01-05T15:00:00.000Z', minutes: 60 })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('button', { name: 'Add an appointment' })).toBeInTheDocument()
})

it('makes an invoice in cents, opens it, and says that the app does not send it', async () => {
  open('/invoices/new?customer=c1')
  expect(await screen.findByLabelText('Customer')).toHaveValue('c1')
  fireEvent.change(screen.getByLabelText('What is the job?'), { target: { value: 'Tap' } })
  fireEvent.change(screen.getByLabelText('How many?'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Price for one ($)'), { target: { value: '45,50' } })
  fireEvent.click(screen.getByLabelText('Add HST (13%)'))
  expect(screen.getByText('$102.83')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Make invoice' }))
  expect(await screen.findByRole('button', { name: 'Print or save as PDF' })).toBeInTheDocument()
  expect(api.post).toHaveBeenCalledWith('/workspace/w1/invoices', { workspaceCustomerId: 'c1', lineItems: [{ description: 'Tap', quantity: 2, unitPrice: 4550 }], tax: 1183, notes: undefined })
  expect(screen.getByText(/The app does not send it/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'I sent it' }))
  await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/workspace/w1/invoices/inv-12345678/send', undefined))
})

it('lists invoices with their state', async () => {
  open('/invoices')
  expect(await screen.findByRole('link', { name: /Maryam.*Not sent.*\$102\.83/ })).toHaveAttribute('href', '/business/w1/invoices/inv-12345678')
})

it('shows commission and share next to the price, and follows a change', async () => {
  open('/prices')
  expect(await screen.findByText('$15.00')).toBeInTheDocument()
  expect(screen.getByText('$135.00')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save price' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Raise the price of Tap repair' }))
  expect(screen.getByText('$15.50')).toBeInTheDocument()
  expect(screen.getByText('$139.50')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Save price' }))
  await waitFor(() => expect(api.put).toHaveBeenCalledWith('/workspaces/w1/service-packages/p1', { finalPrice: 155 }))
})

it('changes the words of a service, and refuses a wrong length', async () => {
  open('/prices')
  expect(await screen.findByText('Parts included')).toBeInTheDocument()
  expect(screen.getByText('60 minutes')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Change Tap repair' }))
  fireEvent.change(screen.getByLabelText('Short description (not required)'), { target: { value: '' } })
  fireEvent.change(screen.getByLabelText('Minutes it takes (not required)'), { target: { value: '1.5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Write whole minutes from 5 to 1440.')
  expect(api.put).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Minutes it takes (not required)'), { target: { value: '90' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(api.put).toHaveBeenCalledWith('/workspaces/w1/service-packages/p1', { name: 'Tap repair', description: null, durationMinutes: 90 }))
})

it('stops offering a service only after a second yes', async () => {
  open('/prices')
  fireEvent.click(await screen.findByRole('button', { name: 'Stop offering' }))
  expect(api.post).not.toHaveBeenCalled()
  fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: 'Stop offering' }))
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/workspaces/w1/service-packages/p1/archive', undefined))
})

it('names the problem when a service with that name exists', async () => {
  vi.mocked(api.put).mockRejectedValue(Object.assign(new Error('409'), { isAxiosError: true, response: { status: 409, data: { code: 'NAME_TAKEN' } } }))
  open('/prices')
  fireEvent.click(await screen.findByRole('button', { name: 'Change Tap repair' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('You have, or had, a service with this name. Choose another name.')).toBeInTheDocument()
})
