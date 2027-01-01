import { describe, expect, it } from 'vitest'
import { mayUseAdminPanel } from './authStore'

describe('who may use the admin panel', () => {
  it.each(['owner', 'platform_admin', 'support', 'finance'])('lets %s in', (role) => {
    expect(mayUseAdminPanel({ roles: [role] })).toBe(true)
  })

  it.each(['customer', 'provider', 'staff', 'developer', 'CUSTOMER'])('keeps %s out', (role) => {
    expect(mayUseAdminPanel({ roles: [role] })).toBe(false)
  })

  it('keeps a person with no stored account out', () => {
    expect(mayUseAdminPanel(null)).toBe(false)
    // A session saved without roles opens sign-in instead of crashing.
    expect(mayUseAdminPanel({} as { roles: string[] })).toBe(false)
  })
})
