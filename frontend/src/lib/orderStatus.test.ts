import { expect, it } from 'vitest'
import { orderStatusLabel } from './orderStatus'

it('speaks to the side that reads it', () => {
  expect(orderStatusLabel('matched')).toBe('Needs your answer')
  expect(orderStatusLabel('matched', 'business')).toBe('Waiting for the customer')
  expect(orderStatusLabel('disputed')).toBe('Under review')
  expect(orderStatusLabel('expired')).toBe('Expired')
})
