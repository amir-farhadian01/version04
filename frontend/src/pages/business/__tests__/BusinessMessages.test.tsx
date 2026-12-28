import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BusinessMessages from '../BusinessMessages.js'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))

vi.mock('../../../lib/api', () => ({ default: { get, post } }))
vi.mock('../../../components/ui/phone/StatusBar', () => ({ StatusBar: () => null }))
vi.mock('../../../components/ui/phone/BottomNav', () => ({
  BottomNav: () => null,
  NavIcons: { home: null, social: null, activity: null, business: null },
}))

const emptyOrdersFixture = { items: [], total: 0, page: 1, pageSize: 50 }

function openMessages() {
  return render(
    <MemoryRouter initialEntries={['/business/business-1/messages']}>
      <Routes>
        <Route path="/business/:workspaceId/messages" element={<BusinessMessages />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.resetAllMocks())

describe('BusinessMessages isolated fixtures', () => {
  it('renders the loading state before the isolated empty fixture resolves', async () => {
    let resolveOrders: ((value: { data: typeof emptyOrdersFixture }) => void) | undefined
    get.mockImplementationOnce(() => new Promise((resolve) => { resolveOrders = resolve }))

    openMessages()

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    resolveOrders?.({ data: emptyOrdersFixture })
    expect(await screen.findByText('No open requests')).toBeInTheDocument()
  })

  it('renders the isolated empty fixture', async () => {
    get.mockResolvedValueOnce({ data: emptyOrdersFixture })

    openMessages()

    expect(await screen.findByText('No open requests')).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('/orders/provider/me', {
      params: { status: ['matching', 'matched', 'contracted', 'paid', 'in_progress'], page: 1, pageSize: 50 },
    })
  })

  it('loads more than the newest 50 orders', async () => {
    const page = (from: number, count: number) => ({ data: {
      total: 60, page: 1, pageSize: 50,
      items: Array.from({ length: count }, (_, index) => ({
        id: `order-${from + index}`, status: 'contracted', phase: 'job', serviceCatalog: { name: `Service ${from + index}` },
        createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z',
      })),
    } })
    get.mockImplementation(async (_path: string, { params }: { params: { page: number } }) => (params.page === 1 ? page(1, 50) : page(51, 10)))
    openMessages()
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }))
    expect(await screen.findByText(/Service 60/)).toBeInTheDocument()
    expect(screen.getByText(/Service 50/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument()
  })

  it('retries an isolated API error without changing the orders contract', async () => {
    get
      .mockRejectedValueOnce({ response: { data: { error: 'Offers are temporarily unavailable' } } })
      .mockResolvedValueOnce({ data: emptyOrdersFixture })

    openMessages()

    expect(await screen.findByRole('alert')).toHaveTextContent('This did not work. Try again.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No open requests')).toBeInTheDocument()
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  })
})

describe('actions of the business', () => {
  const order = (over: object) => ({
    data: {
      ...emptyOrdersFixture,
      items: [{
        id: 'order-1', status: 'matching', phase: 'order', serviceCatalog: { name: 'Oil service' }, scheduledAt: '2027-01-05T15:30:00.000Z',
        createdAt: '2026-12-26T00:00:00.000Z', updatedAt: '2026-12-26T00:00:00.000Z', ...over,
      }],
    },
  })
  const confirmed = {
    status: 'contracted', phase: 'job',
    matchedSummary: { workspace: { id: 'business-1', name: 'Quick Fix' }, package: { name: 'Oil change', finalPrice: 79, currency: 'CAD' } },
  }
  const click = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
  const refusal = (data: object) => ({ response: { data } })

  it('offers accept and decline for an invitation, without a counter-offer', async () => {
    get.mockResolvedValue(order({ invitationStatus: 'invited' }))
    post.mockResolvedValue({ data: {} })
    openMessages()
    expect(await screen.findByRole('button', { name: /Decline/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Counter/ })).not.toBeInTheDocument()
    await click(/Accept/)
    await waitFor(() => expect(post).toHaveBeenCalledWith('/orders/order-1/accept-invite', { accepted: true }))
  })

  it.each([
    [{ code: 'ORDER_CHANGED', error: 'x' }, 'This order changed in the meantime.'],
    [{ error: 'Text of the server' }, 'This did not work. Try again.'],
  ])('shows why an invitation could not be accepted: %j', async (data, text) => {
    get.mockResolvedValue(order({ invitationStatus: 'invited' }))
    post.mockRejectedValue(refusal(data))
    openMessages()
    await click(/Accept/)
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
  })

  it('shows why an invitation could not be declined, and keeps the reason', async () => {
    get.mockResolvedValue(order({ invitationStatus: 'invited' }))
    post.mockRejectedValue(refusal({ code: 'ORDER_CHANGED' }))
    openMessages()
    await click(/Decline/)
    await click('Decline this request')
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 5 characters')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'No staff today' } })
    await click('Decline this request')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('This order changed in the meantime.'))
    expect(post).toHaveBeenCalledWith('/orders/order-1/accept-invite', { accepted: false, declineReason: 'No staff today' })
    expect(screen.getByRole('textbox')).toHaveValue('No staff today')
  })

  it('closes the form of a decline when the request became a booking under it', async () => {
    get.mockResolvedValueOnce(order({ invitationStatus: 'invited' })).mockResolvedValue(order(confirmed))
    openMessages()
    await click('Decline')
    expect(screen.getByRole('textbox')).toBeInTheDocument()
    await click('Look again')
    expect(await screen.findByText('Confirmed')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('waits for the customer after the business accepted, with the area and without buttons', async () => {
    get.mockResolvedValue(order({ invitationStatus: 'accepted', address: 'Toronto, ON' }))
    openMessages()
    expect(await screen.findByText('You accepted. Waiting for the customer to choose.')).toBeInTheDocument()
    expect(screen.getByText('Toronto, ON')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open booking' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Accept|Decline/ })).not.toBeInTheDocument()
  })

  it('shows the address and the name of the customer of a confirmed booking', async () => {
    get.mockResolvedValue(order({ ...confirmed, address: '1 Sample St, Toronto', customer: { displayName: 'Sample Customer' } }))
    openMessages()
    expect(await screen.findByText('1 Sample St, Toronto')).toBeInTheDocument()
    expect(screen.getByText('Sample Customer')).toBeInTheDocument()
  })

  it('cannot answer an invitation after its time has passed', async () => {
    get.mockResolvedValue(order({ invitationStatus: 'invited', matchingExpiresAt: '2026-12-26T01:00:00.000Z' }))
    openMessages()
    expect(await screen.findByText('The time to answer has passed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Accept|Decline/ })).not.toBeInTheDocument()
  })

  it('shows the budget of the customer in dollars', async () => {
    get.mockResolvedValue(order({ invitationStatus: 'invited', budget: 9000 }))
    openMessages()
    expect(await screen.findByText('$90.00')).toBeInTheDocument()
  })

  it('shows a confirmed booking and starts, then finishes the work', async () => {
    get.mockResolvedValueOnce(order(confirmed)).mockResolvedValueOnce(order({ ...confirmed, status: 'in_progress' })).mockResolvedValue({ data: emptyOrdersFixture })
    post.mockResolvedValue({ data: {} })
    openMessages()
    expect(await screen.findByText('Confirmed')).toBeInTheDocument()
    for (const text of ['Oil change', '$79.00', /Jan 5, 2027, 10:30/, /between you and the customer\. No online payment is needed\./]) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: /Accept|Decline/ })).not.toBeInTheDocument()
    await click('Start work')
    expect(await screen.findByText('In progress')).toBeInTheDocument()
    await click('Finish work')
    expect(await screen.findByText('No open requests')).toBeInTheDocument()
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/orders/order-1/start-job', '/orders/order-1/complete'])
  })

  it('shows a match that waits for the customer, without actions that need a confirmed booking', async () => {
    get.mockResolvedValue(order({ ...confirmed, status: 'matched', phase: 'order' }))
    openMessages()
    expect(await screen.findByText('Waiting for the customer to confirm')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Accept|Decline|Start work|Finish work/ })).not.toBeInTheDocument()
  })

  it('shows why the work cannot start yet', async () => {
    get.mockResolvedValue(order(confirmed))
    post.mockRejectedValue(refusal({ code: 'CONTRACT_NOT_APPROVED', error: 'The customer has not approved the contract yet.' }))
    openMessages()
    await click('Start work')
    expect(await screen.findByRole('alert')).toHaveTextContent('The customer has not approved the contract yet.')
    expect(screen.getByRole('button', { name: 'Start work' })).toBeEnabled()
  })

  it('cancels a confirmed booking with a reason, and keeps the reason when it is refused', async () => {
    get.mockResolvedValue(order(confirmed))
    post.mockRejectedValueOnce(refusal({ code: 'WORK_STARTED', error: 'The work has already started' })).mockResolvedValue({ data: {} })
    openMessages()
    await click('Cancel booking')
    await click('Confirm cancellation')
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 5 characters')
    expect(post).not.toHaveBeenCalled()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'No staff that day' } })
    await click('Confirm cancellation')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The work has already started'))
    expect(screen.getByRole('textbox')).toHaveValue('No staff that day')
    get.mockResolvedValue({ data: emptyOrdersFixture })
    await click('Confirm cancellation')
    expect(await screen.findByText('No open requests')).toBeInTheDocument()
    expect(post).toHaveBeenLastCalledWith('/orders/order-1/cancel', { reason: 'No staff that day' })
  })

  it.each([['in_progress'], ['matched'], ['matching']])('offers no cancellation while the order is %s', async (status) => {
    get.mockResolvedValue(order({ ...confirmed, status }))
    openMessages()
    await screen.findByText('Oil service', { exact: false })
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('answers a new time that the customer proposes', async () => {
    const timeProposal = { id: 'proposal-1', status: 'open', proposedBy: 'customer', startAt: '2027-01-08T17:00:00.000Z' }
    get.mockResolvedValueOnce(order({ ...confirmed, timeProposal })).mockResolvedValue(order({ ...confirmed, scheduledAt: timeProposal.startAt }))
    post.mockResolvedValue({ data: {} })
    openMessages()
    expect(await screen.findByText(/The customer proposes a new time: Jan 8, 2027/)).toBeInTheDocument()
    await click('Accept new time')
    expect(await screen.findByText(/^Jan 8, 2027/)).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/orders/order-1/time-proposals/proposal-1/accept')
  })

  it('loads the tab that is shown when an action ends after a change of tab', async () => {
    const cancelled = { ...confirmed, status: 'cancelled', cancelReason: 'Changed my plans', cancelledBy: 'customer' }
    get.mockImplementation(async (_path: string, { params }: { params: { status: string[] } }) =>
      order(params.status.includes('cancelled') ? cancelled : confirmed))
    let finish = (_value: object) => {}
    post.mockImplementation(() => new Promise((resolve) => { finish = resolve }))
    openMessages()
    await click('Start work')
    await click('Cancelled')
    await screen.findByText('This order was cancelled by the customer.')
    finish({ data: {} })
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3))
    expect(get.mock.calls[2][1].params.status).toEqual(['cancelled'])
    expect(await screen.findByText('This order was cancelled by the customer.')).toBeInTheDocument()
  })

  it('shows who cancelled an order and why', async () => {
    get.mockResolvedValue(order({ ...confirmed, status: 'cancelled', cancelReason: 'Changed my plans', cancelledBy: 'customer' }))
    openMessages()
    await click('Cancelled')
    expect(await screen.findByText('This order was cancelled by the customer.')).toBeInTheDocument()
    expect(screen.getByText('Reason: Changed my plans')).toBeInTheDocument()
  })

  it('shows the package price of a finished order', async () => {
    get.mockResolvedValue(order({ ...confirmed, status: 'completed' }))
    openMessages()
    await click('Done')
    expect(await screen.findByText('$79.00')).toBeInTheDocument()
  })
})
