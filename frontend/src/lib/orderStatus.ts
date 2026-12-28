import type { WordKey } from '../i18n'
import type { OrderStatus } from '../services/orders'

const CUSTOMER_WORDS: Record<OrderStatus, WordKey> = {
  draft: 'order.stDraft',
  submitted: 'order.stSubmitted',
  matching: 'order.stMatching',
  matched: 'booking.answer',
  contracted: 'order.stContracted',
  paid: 'order.stPaid',
  in_progress: 'order.stInProgress',
  completed: 'order.stCompleted',
  disputed: 'order.stDisputed',
  expired: 'order.stExpired',
  cancelled: 'order.stCancelled',
  closed: 'order.stClosed',
}

/** An order the customer still has something to expect from. */
export const ACTIVE_STATUSES: OrderStatus[] = ['draft', 'submitted', 'matching', 'matched', 'contracted', 'paid', 'in_progress', 'disputed']
export const PAST_STATUSES: OrderStatus[] = ['completed', 'cancelled', 'closed', 'expired']

/** The same words for a status on every page, from the side of the person who reads it. */
export function orderStatusWord(status: OrderStatus, viewer: 'customer' | 'business' = 'customer'): WordKey {
  if (viewer === 'business' && status === 'matched') return 'order.stWaiting'
  return CUSTOMER_WORDS[status]
}
