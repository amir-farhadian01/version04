import { expect, it } from 'vitest'
import { orderStatusWord } from './orderStatus'

it('speaks to the side that reads it', () => {
  expect(orderStatusWord('matched')).toBe('booking.answer')
  expect(orderStatusWord('matched', 'business')).toBe('order.stWaiting')
  expect(orderStatusWord('disputed')).toBe('order.stDisputed')
  expect(orderStatusWord('expired')).toBe('order.stExpired')
})
