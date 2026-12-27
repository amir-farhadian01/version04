import { describe, expect, it } from 'vitest'
import { resolveRedirect, safeNextPath, signInPath } from './authRedirect.js'

describe('safeNextPath', () => {
  it('keeps same-site paths', () => expect(safeNextPath('/order/new')).toBe('/order/new'))
  it.each(['//evil.com', '/\\evil.com', '/a\tb', 'https://evil.com', '/auth/login'])('rejects %j', (value) =>
    expect(safeNextPath(value)).toBeNull())
})

describe('signInPath', () => {
  it('comes back to the same page', () => {
    const path = signInPath({ pathname: '/app/orders', search: '?x=1&y=2' })
    expect(safeNextPath(new URLSearchParams(path.split('?')[1]).get('next'))).toBe('/app/orders?x=1&y=2')
  })
  it('leaves home to the role', () => expect(signInPath({ pathname: '/', search: '' })).toBe('/auth/login'))
})

describe('resolveRedirect', () => {
  it('sends admins to the dashboard this app serves', () => expect(resolveRedirect(['platform_admin'])).toBe('/dashboard'))
  it('sends staff to their workspace', () => expect(resolveRedirect(['EMPLOYEE'], 'w1')).toBe('/business/w1'))
  it('sends customers home', () => expect(resolveRedirect(['customer'])).toBe('/app/home'))
})
