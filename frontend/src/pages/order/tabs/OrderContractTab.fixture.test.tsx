import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import OrderContractTab from './OrderContractTab.js'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), approve: vi.fn(), reject: vi.fn() }))
vi.mock('../../../services/orderContracts.js', () => ({ fetchContractBundle: mocks.fetch, approveContract: mocks.approve, rejectContract: mocks.reject }))

vi.mock('../../../store/authStore.js', () => ({ useAuthStore: (selector: (state: { user: { id: string } }) => unknown) => selector({ user: { id: 'customer-fixture' } }) }))

afterEach(() => { mocks.fetch.mockReset(); mocks.approve.mockReset(); mocks.reject.mockReset() })

it('approves the sent contract from an isolated fixture', async () => {
  mocks.fetch.mockResolvedValue({ contract: { id: 'contract-fixture', orderId: 'order-fixture', currentVersionId: 'version-fixture', currentVersion: { id: 'version-fixture', versionNumber: 1, status: 'sent', title: 'Fixture agreement', termsMarkdown: 'Fixture terms', policiesMarkdown: null, scopeSummary: 'Fixture scope', amount: 4200, currency: 'CAD', sentAt: null, reviewedAt: null, reviewNote: null, createdAt: '2026-11-25T00:00:00.000Z' } }, versions: [{ id: 'version-fixture', versionNumber: 1, status: 'sent', title: 'Fixture agreement', termsMarkdown: 'Fixture terms', policiesMarkdown: null, scopeSummary: 'Fixture scope', amount: 4200, currency: 'CAD', sentAt: null, reviewedAt: null, reviewNote: null, createdAt: '2026-11-25T00:00:00.000Z' }], events: [] })
  mocks.approve.mockResolvedValue({ id: 'version-fixture', status: 'approved' })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(<QueryClientProvider client={client}><OrderContractTab orderId="order-fixture" order={{ id: 'order-fixture', customerId: 'customer-fixture', status: 'contracted' } as never} /></QueryClientProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
  await waitFor(() => expect(mocks.approve).toHaveBeenCalledWith('order-fixture', 'version-fixture'))
  expect(await screen.findByText('Contract approved.')).toBeTruthy()
})

it('offers a sent contract for approval although the order has no approved version yet, but not to the business', async () => {
  const sent = { id: 'version-1', versionNumber: 1, status: 'sent', title: 'First agreement', termsMarkdown: 'Terms', policiesMarkdown: null, scopeSummary: null, amount: 79, currency: 'CAD', sentAt: null, reviewedAt: null, reviewNote: null, createdAt: '2026-12-26T00:00:00.000Z' }
  mocks.fetch.mockResolvedValue({ contract: { id: 'contract-1', orderId: 'order-1', currentVersionId: null, currentVersion: null }, versions: [sent], events: [] })
  const show = (customerId: string) => render(<QueryClientProvider client={new QueryClient()}><OrderContractTab orderId="order-1" order={{ id: 'order-1', customerId, status: 'contracted' } as never} /></QueryClientProvider>)
  const page = show('customer-fixture')
  expect(await screen.findByText('First agreement')).toBeTruthy()
  expect(screen.getByText('$79.00')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy()
  page.unmount()
  show('somebody-else')
  expect(await screen.findByText('First agreement')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()
})

it.each([
  ['CAPACITY_EXCEEDED', /this contract cannot be approved/],
  ['CONTRACT_OF_ANOTHER_BUSINESS', /Ask the business for a new one/],
  ['CONTRACT_PRICE_CHANGED', /not the price of your booking/],
  [undefined, /was not saved/],
])('says why a contract was not approved: %s', async (code, text) => {
  const sent = { id: 'version-1', versionNumber: 1, status: 'sent', title: 'First agreement', termsMarkdown: 'Terms', policiesMarkdown: null, scopeSummary: null, amount: 79, currency: 'CAD', createdAt: '2026-12-26T00:00:00.000Z' }
  mocks.fetch.mockResolvedValue({ contract: null, versions: [sent], events: [] })
  mocks.approve.mockRejectedValue({ response: { status: 409, data: { code, error: 'Text of the server.' } } })
  render(<QueryClientProvider client={new QueryClient()}><OrderContractTab orderId="order-1" order={{ id: 'order-1', customerId: 'customer-fixture', status: 'contracted' } as never} /></QueryClientProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
  expect(await screen.findByText(text)).toBeTruthy()
})
