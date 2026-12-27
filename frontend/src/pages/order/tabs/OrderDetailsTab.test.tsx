import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import OrderDetailsTab from './OrderDetailsTab.js'

const show = (over: object, viewer?: 'business') => render(<OrderDetailsTab viewer={viewer} order={{
  id: 'order-1', status: 'in_progress', description: 'Synthetic', urgency: 'standard', address: 'Synthetic', scheduledAt: null,
  scheduleFlexibility: 'asap', budget: null, budgetMin: null, budgetMax: null, payment: { status: 'none', lastAmount: null, currency: null }, ...over,
} as never} />)

it('does not claim a payment or a contract that did not happen', () => {
  show({})
  expect(screen.getByText('Booking confirmed')).toBeInTheDocument()
  expect(screen.getByText('Job in progress')).toBeInTheDocument()
  expect(screen.queryByText(/Payment received|Contract approved|NaN/)).not.toBeInTheDocument()
})

it('keeps the payment step of an order that was paid online', () => {
  show({ payment: { status: 'paid', lastAmount: 79, currency: 'CAD' } })
  expect(screen.getByText('Payment received')).toBeInTheDocument()
})

it('tells the business, not the customer, how urgent the job is', () => {
  const { unmount } = show({ urgency: 'high' })
  expect(screen.queryByText('Urgency')).toBeNull()
  unmount()
  show({ urgency: 'high' }, 'business')
  expect(screen.getByText('High')).toBeInTheDocument()
})
