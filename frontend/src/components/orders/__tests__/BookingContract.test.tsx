import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { BookingContract } from '../BookingContract.js'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../../lib/api', () => ({ default: { get, post } }))

let versions: Array<Record<string, unknown>>
beforeEach(() => {
  vi.resetAllMocks()
  versions = []
  get.mockImplementation(async () => ({ data: { contract: null, versions: structuredClone(versions), events: [] } }))
  post.mockImplementation(async (path: string, body?: { termsMarkdown: string }) => {
    if (path.endsWith('/draft')) versions = [{ id: 'v1', versionNumber: 1, status: 'draft', ...body }]
    else versions[0]!.status = 'sent'
    return { data: { version: versions[0] } }
  })
})

const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
const show = () => render(
  <BookingContract orderId="order-1" service="Oil change" packageName="Fast" price={79} currency="CAD" time="Jan 5, 2027, 10:30 AM" address="1 Sample St" description="Please change the oil." />,
)

it('loads the contract only when the business opens it', () => {
  show()
  expect(get).not.toHaveBeenCalled()
})

it('starts from the booking, saves a draft and sends it with the price of the package', async () => {
  show()
  await click('Contract (optional)')
  await click('Write a contract')
  const text = screen.getByRole('textbox') as HTMLTextAreaElement
  for (const line of ['Service: Oil change', 'Price: CAD 79.00', 'Place: 1 Sample St', 'Please change the oil.']) expect(text.value).toContain(line)
  fireEvent.change(text, { target: { value: ' ' } })
  await click('Send to the customer')
  expect(await screen.findByRole('alert')).toHaveTextContent('Write what you agree on.')
  expect(post).not.toHaveBeenCalled()

  fireEvent.change(text, { target: { value: 'Oil and filter' } })
  await click('Save for later')
  expect(await screen.findByRole('status')).toHaveTextContent('The customer does not see it yet.')
  await click('Send to the customer')
  expect(await screen.findByText('Sent. The work can start after the customer approves it.')).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith('/orders/order-1/contracts/draft', { title: 'Agreement for Oil change', termsMarkdown: 'Oil and filter', amount: 79, currency: 'CAD' })
  expect(post).toHaveBeenLastCalledWith('/orders/order-1/contracts/v1/send')
})

it('opens the saved draft again after closing it, and needs no answer after sending', async () => {
  versions = [{ id: 'v0', versionNumber: 1, status: 'approved', termsMarkdown: 'Agreed text' }, { id: 'v1', versionNumber: 2, status: 'draft', termsMarkdown: 'Change' }]
  show()
  await click('Contract (optional)')
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Second text' } })
  await click('Save for later')
  await screen.findByRole('status')
  await click('Close')
  await click('Continue the draft')
  expect(screen.getByRole('textbox')).toHaveValue('Second text')
  get.mockRejectedValue(new Error('offline'))
  await click('Send to the customer')
  expect(await screen.findByText('Sent. The work can start after the customer approves it.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('shows the answer of the customer when the business checks for it', async () => {
  versions = [{ id: 'v1', versionNumber: 1, status: 'sent', termsMarkdown: 'Text' }]
  show()
  await click('Contract (optional)')
  await screen.findByRole('button', { name: 'Check for an answer' })
  versions[0]!.status = 'approved'
  await click('Check for an answer')
  expect(await screen.findByText('The customer approved the contract.')).toBeInTheDocument()
})

it('keeps the text when it could not be sent', async () => {
  versions = [{ id: 'v1', versionNumber: 1, status: 'draft', termsMarkdown: 'Saved text' }]
  post.mockRejectedValue({ response: { data: { error: 'The order changed in the meantime' } } })
  show()
  await click('Contract (optional)')
  await click('Send to the customer')
  expect(await screen.findByRole('alert')).toHaveTextContent('The order changed in the meantime')
  expect(screen.getByRole('textbox')).toHaveValue('Saved text')
})

it('shows why the customer declined and starts the new version from the last text', async () => {
  versions = [{ id: 'v1', versionNumber: 1, status: 'rejected', termsMarkdown: 'First text', reviewNote: 'Add the filter' }]
  show()
  await click('Contract (optional)')
  expect(await screen.findByText('Reason: Add the filter')).toBeInTheDocument()
  await click('Write a new version')
  expect(screen.getByRole('textbox')).toHaveValue('First text')
})

it('offers no new version of an approved contract', async () => {
  versions = [{ id: 'v1', versionNumber: 1, status: 'approved', termsMarkdown: 'Agreed text' }]
  show()
  await click('Contract (optional)')
  expect(await screen.findByText('The customer approved the contract.')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument())
})
