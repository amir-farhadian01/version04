import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import OrderDetail from '../OrderDetail.js'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  currentUser: { id: 'customer-1' } as { id: string } | null,
}))

vi.mock('../../../lib/api.js', () => ({ default: { get: mocks.get, post: mocks.post } }))
vi.mock('../../../store/authStore.js', () => ({ useAuthStore: (selector: (state: { user: typeof mocks.currentUser }) => unknown) => selector({ user: mocks.currentUser }) }))
vi.mock('../tabs/OrderDetailsTab.js', () => ({ default: () => <div>details</div> }))
vi.mock('../tabs/OrderContractTab.js', () => ({ default: () => <div>contract</div> }))
vi.mock('../tabs/OrderChatTab.js', () => ({ default: () => <div>chat</div> }))

const matchingOrder = {
  id: 'order-1', offerId: 'offer-1', orderId: 'order-1', jobId: null, customerId: 'customer-1', serviceCatalogId: 'catalog-1',
  description: 'Synthetic request', descriptionAiAssisted: false, scheduledAt: null, scheduleFlexibility: 'flexible', address: 'Synthetic',
  locationLat: null, locationLng: null, entryPoint: 'web', urgency: 'normal', status: 'matching', phase: 'offer',
  matchedPackageId: null, matchedProviderId: null, matchedWorkspaceId: null, assignedStaffId: null, assignedStaff: null,
  autoMatchExhausted: false, matchingExpiresAt: null, customerPicks: null, budget: null, budgetMin: null, budgetMax: null,
  cancelReason: null, cancelledAt: null, submittedAt: null, createdAt: '2026-11-23T00:00:00.000Z', updatedAt: '2026-11-23T00:00:00.000Z',
  schema: null, staleSnapshot: false, payment: null, matchedSummary: null, customerReview: null, customerContract: null,
}

function renderDetail() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/orders/order-1']}>
        <Routes><Route path="/app/orders/:id" element={<OrderDetail />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  mocks.currentUser = { id: 'customer-1' }
  mocks.get.mockReset()
  mocks.post.mockReset()
})

it('renders accepted offers and selects the exact attempt before refreshing the order', async () => {
  mocks.get.mockImplementation((url: string) => {
    if (url === '/orders/order-1') return Promise.resolve({ data: matchingOrder })
    if (url === '/orders/order-1/candidates') return Promise.resolve({ data: { candidates: [{ attemptId: 'attempt-1', providerName: 'Provider', workspaceName: 'Workspace', packageName: 'Package', packageFinalPrice: 42, packageCurrency: 'CAD' }] } })
    throw new Error(`Unexpected GET ${url}`)
  })
  mocks.post.mockResolvedValue({ data: {} })
  renderDetail()

  const select = await screen.findByRole('button', { name: 'Select Provider' })
  fireEvent.click(select)

  await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/orders/order-1/select-provider', { attemptId: 'attempt-1', price: 42, currency: 'CAD' }))
  await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/orders/order-1'))
})

it('does not request or reveal candidates when the signed-in user does not own the order', async () => {
  mocks.currentUser = { id: 'other-customer' }
  mocks.get.mockResolvedValue({ data: matchingOrder })
  renderDetail()

  await screen.findByText('Finding a business')
  expect(screen.queryByText('Provider offers')).not.toBeInTheDocument()
  expect(mocks.get).toHaveBeenCalledWith('/orders/order-1')
  expect(mocks.get).not.toHaveBeenCalledWith('/orders/order-1/candidates')
})

const confirmedOrder = {
  ...matchingOrder, status: 'contracted', phase: 'job', scheduledAt: '2027-01-05T15:30:00.000Z',
  payment: { status: 'none', lastAmount: null, currency: null },
  matchedSummary: {
    provider: { id: 'provider-1', displayName: 'Provider' }, workspace: { id: 'workspace-1', name: 'Workspace' },
    package: { id: 'package-1', name: 'Oil change', finalPrice: 79, currency: 'CAD' },
  },
}
const notice = /made by agreement or in person between you and the provider\. No online payment is needed\./

it('shows a confirmed booking with business, package, price, time and the official payment text', async () => {
  mocks.get.mockResolvedValue({ data: confirmedOrder })
  renderDetail()
  const steps = await screen.findAllByRole('listitem')
  expect(steps.map((step) => step.textContent)).toEqual(['Requested', 'Confirmed', 'Work day', 'Done'])
  expect(steps[1]).toHaveAttribute('aria-current', 'step')
  expect(screen.getAllByText('Confirmed')).toHaveLength(2)
  expect(screen.getByText('Your booking is confirmed')).toBeInTheDocument()
  for (const text of ['Workspace', 'Oil change', 'CAD 79.00', notice, /Jan 5, 2027/]) {
    expect(screen.getByText(text)).toBeInTheDocument()
  }
  expect(screen.queryByText(/Contracted|Contract approved|Work starts after you approve/)).not.toBeInTheDocument()
})

it('tells the customer when a sent contract waits for an approval', async () => {
  mocks.get.mockResolvedValue({ data: { ...confirmedOrder, customerContract: { id: 'c', currentVersion: { id: 'v', status: 'sent' } } } })
  renderDetail()
  fireEvent.click(await screen.findByRole('button', { name: 'Review contract' }))
  expect(screen.getByText('contract')).toBeInTheDocument()
})

it.each([['paid online', { payment: { status: 'paid', lastAmount: 79, currency: 'CAD' } }], ['cancelled', { status: 'cancelled' }]])(
  'does not show the payment text for an order that is %s', async (_name, change) => {
    mocks.get.mockResolvedValue({ data: { ...confirmedOrder, ...change } })
    renderDetail()
    await screen.findByText('Oil change')
    expect(screen.queryByText(notice)).not.toBeInTheDocument()
  })

const matchedOrder = { ...confirmedOrder, status: 'matched', phase: 'order', matchedPackageId: 'package-1' }

it('lets the customer confirm a matched business, and shows it as confirmed only afterwards', async () => {
  let order = matchedOrder
  mocks.get.mockImplementation(async () => ({ data: order }))
  mocks.post.mockImplementation(async () => { order = { ...matchedOrder, status: 'contracted' }; return { data: {} } })
  renderDetail()
  const confirm = await screen.findByRole('button', { name: 'Confirm booking' })
  expect(screen.queryByText('Your booking is confirmed')).not.toBeInTheDocument()
  expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step')
  fireEvent.click(confirm)
  expect(await screen.findByText('Your booking is confirmed')).toBeInTheDocument()
  await waitFor(() => expect(screen.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step'))
  expect(mocks.post).toHaveBeenCalledWith('/orders/order-1/confirm-booking', { packageId: 'package-1', price: 79, currency: 'CAD' })
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
})

it('shows why a match could not be confirmed', async () => {
  mocks.get.mockResolvedValue({ data: matchedOrder })
  mocks.post.mockRejectedValue({ response: { data: { message: 'This business is not available for booking right now.' } } })
  renderDetail()
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm booking' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('This business is not available for booking right now.')
})

it('does not offer the confirmation to the business', async () => {
  mocks.currentUser = { id: 'provider-1' }
  mocks.get.mockResolvedValue({ data: matchedOrder })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryByRole('button', { name: 'Confirm booking' })).not.toBeInTheDocument()
})

const refusal = (code: string, message = 'From the server') => ({ response: { data: { code, message } } })
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

it('says that the chosen business is full and lets the customer pick another one', async () => {
  const offer = (n: number) => ({ attemptId: `attempt-${n}`, providerName: `Provider ${n}`, workspaceName: 'Workspace', packageName: 'Package', packageFinalPrice: 42, packageCurrency: 'CAD' })
  mocks.get.mockImplementation(async (url: string) => ({ data: url.endsWith('/candidates') ? { candidates: [offer(1), offer(2)] } : matchingOrder }))
  mocks.post.mockRejectedValueOnce(refusal('CAPACITY_EXCEEDED')).mockResolvedValue({ data: {} })
  renderDetail()
  await click('Select Provider 1')
  expect(await screen.findByRole('alert')).toHaveTextContent('This business is full at the time you chose. Your request and the other offers are still open')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Select Provider 2' })).toBeEnabled())
  await click('Select Provider 2')
  await waitFor(() => expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/select-provider', { attemptId: 'attempt-2', price: 42, currency: 'CAD' }))
})

it('shows a price that changed before the customer chooses again', async () => {
  let packageFinalPrice = 42
  const offer = { attemptId: 'attempt-1', providerName: 'Provider', workspaceName: 'Workspace', packageName: 'Package', packageCurrency: 'CAD' }
  mocks.get.mockImplementation(async (url: string) => ({ data: url.endsWith('/candidates') ? { candidates: [{ ...offer, packageFinalPrice }] } : matchingOrder }))
  mocks.post.mockImplementationOnce(async () => { packageFinalPrice = 50; throw refusal('PRICE_CHANGED') }).mockResolvedValue({ data: {} })
  renderDetail()
  await click('Select Provider')
  expect(await screen.findByRole('alert')).toHaveTextContent('changed its price')
  expect(await screen.findByText(/CAD 50.00/)).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Select Provider' })).toBeEnabled())
  await click('Select Provider')
  await waitFor(() => expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/select-provider', { attemptId: 'attempt-1', price: 50, currency: 'CAD' }))
})

it('looks for another business when the one that was found is full', async () => {
  let order: object = matchedOrder
  mocks.get.mockImplementation(async (url: string) => ({ data: url.endsWith('/candidates') ? { candidates: [] } : order }))
  mocks.post.mockRejectedValueOnce(refusal('CAPACITY_EXCEEDED'))
  renderDetail()
  await click('Confirm booking')
  expect(await screen.findByRole('alert')).toHaveTextContent('Your request is still open: look for another business.')
  mocks.post.mockImplementation(async () => { order = { ...matchingOrder, status: 'submitted', lastSubmitMatchOutcome: 'no_eligible_providers' }; return { data: {} } })
  await click('Look for another business')
  expect(await screen.findByText('Your request is saved, but no business is available for it right now.')).toBeInTheDocument()
  expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/refuse-match', { packageId: 'package-1' })
  expect(screen.getByRole('button', { name: 'Cancel order' })).toBeInTheDocument()
})

it('cancels with a reason and shows who cancelled', async () => {
  let order: object = confirmedOrder
  mocks.get.mockImplementation(async () => ({ data: order }))
  mocks.post.mockRejectedValueOnce(refusal('ORDER_CHANGED', 'The order changed in the meantime.'))
  renderDetail()
  await click('Cancel order')
  await click('Confirm cancellation')
  expect(screen.getByRole('alert')).toHaveTextContent('at least 5 characters')
  expect(mocks.post).not.toHaveBeenCalled()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Changed my plans ' } })
  await click('Confirm cancellation')
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The order changed in the meantime.'))
  mocks.post.mockImplementation(async () => { order = { ...confirmedOrder, status: 'cancelled', cancelReason: 'Changed my plans', cancelledBy: 'customer' }; return { data: {} } })
  await click('Confirm cancellation')
  expect(await screen.findByText('You cancelled this order.')).toBeInTheDocument()
  expect(screen.getByText('Reason: Changed my plans')).toBeInTheDocument()
  expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/cancel', { reason: 'Changed my plans' })
  expect(screen.queryByRole('button', { name: /Cancel order|Confirm cancellation/ })).not.toBeInTheDocument()
})

it.each([
  ['customer-1', 'business', 'This order was cancelled by the business.'],
  ['provider-1', 'customer', 'This order was cancelled by the customer.'],
  ['provider-1', 'business', 'Your business cancelled this order.'],
  ['customer-1', 'support', 'This order was cancelled by support.'],
  ['customer-1', null, 'This order was cancelled.'],
])('tells %s about a cancellation by %s', async (viewer, cancelledBy, text) => {
  mocks.currentUser = { id: viewer }
  mocks.get.mockResolvedValue({ data: { ...confirmedOrder, status: 'cancelled', cancelReason: 'No staff', cancelledBy } })
  renderDetail()
  expect(await screen.findByText(text)).toBeInTheDocument()
})

it.each(['in_progress', 'completed', 'closed', 'cancelled'])('offers no cancellation for a %s order', async (status) => {
  mocks.get.mockResolvedValue({ data: { ...confirmedOrder, status } })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
})

it('offers the refusal and the cancellation of the customer to nobody else', async () => {
  mocks.currentUser = { id: 'provider-1' }
  mocks.get.mockResolvedValue({ data: matchedOrder })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryByRole('button', { name: /Look for another|Cancel order/ })).not.toBeInTheDocument()
})

it('does not say that nobody was found for a custom order that waits for its business', async () => {
  mocks.get.mockResolvedValue({ data: { ...confirmedOrder, status: 'submitted', matchedWorkspaceId: 'workspace-1' } })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryByText(/no business/)).not.toBeInTheDocument()
})

const proposal = (over: object = {}) => ({ id: 'proposal-1', status: 'open', proposedBy: 'business', startAt: '2027-01-08T17:00:00.000Z', ...over })
const booking = (over: object = {}) => ({ ...confirmedOrder, viewerSide: 'customer', timeProposal: null, ...over })

it('proposes another time and shows that it waits, with the current time', async () => {
  let order: object = booking()
  mocks.get.mockImplementation(async () => ({ data: order }))
  mocks.post.mockImplementation(async () => { order = booking({ timeProposal: proposal({ proposedBy: 'customer' }) }); return { data: {} } })
  renderDetail()
  await click('Propose another time')
  await click('Send proposal')
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a date and time in the future.')
  fireEvent.change(screen.getByLabelText(/New date and time/), { target: { value: '2036-01-08T12:00' } })
  await click('Send proposal')
  expect(await screen.findByText(/You proposed a new time: Jan 8, 2027.*Waiting for the business.*current time stays: Jan 5, 2027/)).toBeInTheDocument()
  expect(mocks.post).toHaveBeenCalledWith('/orders/order-1/time-proposals', { startAt: new Date('2036-01-08T12:00').toISOString() })
  await click('Withdraw proposal')
  await waitFor(() => expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/time-proposals/proposal-1/withdraw'))
})

it.each([['customer', 'This business is full'], ['business', 'Your business is already full']])(
  'lets the %s answer a proposal, and says when the time is full', async (viewerSide, full) => {
    const proposedBy = viewerSide === 'customer' ? 'business' : 'customer'
    mocks.get.mockResolvedValue({ data: booking({ viewerSide, timeProposal: proposal({ proposedBy }) }) })
    mocks.post.mockRejectedValueOnce(refusal('CAPACITY_EXCEEDED')).mockResolvedValue({ data: {} })
    renderDetail()
    expect(await screen.findByText(new RegExp(`The ${proposedBy} proposes a new time: Jan 8, 2027`))).toBeInTheDocument()
    await click('Accept new time')
    expect(await screen.findByRole('alert')).toHaveTextContent(full)
    await click('Decline new time')
    await waitFor(() => expect(mocks.post).toHaveBeenLastCalledWith('/orders/order-1/time-proposals/proposal-1/decline'))
  })

it.each([
  ['matched', 'customer'], ['in_progress', 'customer'], ['completed', 'business'], ['contracted', null],
])('offers no change of time for a %s order to the side %s', async (status, viewerSide) => {
  mocks.get.mockResolvedValue({ data: booking({ status, viewerSide, timeProposal: proposal() }) })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryByRole('button', { name: /new time|another time/ })).not.toBeInTheDocument()
})

it.each([
  ['completed', true], ['closed', true], ['cancelled', true], ['contracted', false], ['matching', false],
])('offers to book again after a %s order: %s', async (status, offered) => {
  mocks.get.mockResolvedValue({ data: { ...confirmedOrder, status } })
  renderDetail()
  await screen.findByText('Oil change')
  expect(screen.queryAllByRole('button', { name: 'Book again' })).toHaveLength(offered ? 1 : 0)
})

it('says that the earlier business could not take the new request', async () => {
  mocks.get.mockResolvedValue({ data: { ...matchedOrder, rebookedFrom: { businessName: 'Quick Fix', asked: false } } })
  renderDetail()
  expect(await screen.findByText(/Quick Fix is not available for this request/)).toBeInTheDocument()
})

it.each([
  [true, 'This is the business you chose.'], [false, 'This business was found for you.'],
])('says whether the business found is the chosen one: %s', async (chosen, text) => {
  const businessName = chosen ? matchedOrder.matchedSummary.workspace.name : 'Quick Fix'
  mocks.get.mockResolvedValue({ data: { ...matchedOrder, rebookedFrom: { businessName, asked: chosen } } })
  renderDetail()
  expect(await screen.findByText(new RegExp(text))).toBeInTheDocument()
})

it('says that the chosen business said no', async () => {
  mocks.get.mockResolvedValue({ data: { ...matchedOrder, rebookedFrom: { businessName: 'Quick Fix', asked: true, turnedDown: true } } })
  renderDetail()
  expect(await screen.findByText('Quick Fix cannot take this request. We looked for other businesses.')).toBeInTheDocument()
})

it('names the order by its service and uses the words of the order list', async () => {
  mocks.get.mockImplementation((url: string) => Promise.resolve({ data: url === '/orders/order-1' ? { ...matchingOrder, serviceCatalog: { name: 'Home Cleaning' } } : { candidates: [] } }))
  renderDetail()
  expect(await screen.findByRole('heading', { name: 'Home Cleaning' })).toBeInTheDocument()
  expect(screen.getByText('Finding a business')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Cancel order/ })).toBeInTheDocument()
})
