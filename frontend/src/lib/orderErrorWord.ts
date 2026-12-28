import type { WordKey } from '../i18n'
import { apiErrorCode } from './apiError.js'

const WORDS = new Map<string | undefined, WordKey>(Object.entries({
  ADDRESS_NOT_FOUND: 'order.badAddress',
  STAFF_PHOTO_REQUIRED: 'order.badAnswers',
  SERVICE_UNAVAILABLE: 'order.serviceGone',
  ORDER_NOT_FINISHED: 'order.rbNotYet',
  PRICE_CHANGED: 'order.priceChanged',
  CONTRACT_PRICE_CHANGED: 'order.ctPrice',
  CONTRACT_OF_ANOTHER_BUSINESS: 'order.ctOther',
  PROVIDER_NOT_ELIGIBLE: 'order.notBookable',
  ORDER_CHANGED: 'order.changed',
  ORDER_STATE: 'order.changed',
  PROPOSAL_OPEN: 'order.changed',
  PROPOSAL_CLOSED: 'order.changed',
  BOOKING_NOT_CONFIRMED: 'order.changed',
  CONTRACT_NOT_APPROVED: 'req.contractFirst',
  INSUFFICIENT_STOCK: 'req.noStock',
  WORK_STARTED: 'order.started',
  TIME_PASSED: 'order.tPassed',
  TOO_FAR: 'order.tFar',
  TOO_MANY_PROPOSALS: 'order.tMany',
  SAME_TIME: 'order.tSame',
} as const))

/** The words for an answer of the server about an order. Its own text is English, so an answer without a known code gets `fallback`. */
export function orderErrorWord(error: unknown, fallback: WordKey): WordKey {
  return WORDS.get(apiErrorCode(error)) ?? fallback
}
