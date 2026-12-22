import { describe, expect, it } from 'vitest'
import { resolveRedirect, safeNextPath } from './authRedirect.js'

describe('safeNextPath', () => {
  it('keeps same-site paths', () => expect(safeNextPath('/order/new')).toBe('/order/new'))
  it.each(['//evil.com', '/\\evil.com', '/a\tb', 'https://evil.com', '/auth/login'])('rejects %j', (value) =>
    expect(safeNextPath(value)).toBeNull())
})

describe('resolveRedirect', () => {
  it('sends admins to the dashboard this app serves', () => expect(resolveRedirect(['platform_admin'])).toBe('/dashboard'))
  it('sends staff to their workspace', () => expect(resolveRedirect(['EMPLOYEE'], 'w1')).toBe('/business/w1'))
  it('sends customers home', () => expect(resolveRedirect(['customer'])).toBe('/app/home'))
})
