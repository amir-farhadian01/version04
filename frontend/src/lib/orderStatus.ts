import type { OrderStatus } from '../services/orders'

const CUSTOMER_LABELS: Record<OrderStatus, string> = {
  draft: 'Draft',
  submitted: 'Request saved',
  matching: 'Finding a business',
  matched: 'Needs your answer',
  contracted: 'Confirmed',
  paid: 'Paid',
  in_progress: 'In progress',
  completed: 'Completed',
  disputed: 'Under review',
  expired: 'Expired',
  cancelled: 'Cancelled',
  closed: 'Closed',
}

/** An order the customer still has something to expect from. */
export const ACTIVE_STATUSES: OrderStatus[] = ['draft', 'submitted', 'matching', 'matched', 'contracted', 'paid', 'in_progress', 'disputed']
export const PAST_STATUSES: OrderStatus[] = ['completed', 'cancelled', 'closed', 'expired']

/** The same words for a status on every page, from the side of the person who reads it. */
export function orderStatusLabel(status: string, viewer: 'customer' | 'business' = 'customer'): string {
  if (viewer === 'business' && status === 'matched') return 'Waiting for the customer'
  return CUSTOMER_LABELS[status as OrderStatus] ?? status
}
