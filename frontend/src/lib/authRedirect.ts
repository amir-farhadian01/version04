/** Where a person lands after signing in, by role. */
const ROLE_REDIRECTS: Array<[string, string]> = [
  ['platform_admin', '/admin'],
  ['admin', '/admin'],
  ['business_owner', '/business'],
  ['solo_provider', '/business'],
  ['provider', '/business'],
  ['customer', '/app/home'],
]

export function resolveRedirect(roles: string[] | undefined, companyId?: string | null): string {
  const lowered = (roles ?? []).map((role) => role.toLowerCase())
  for (const [role, path] of ROLE_REDIRECTS) {
    if (!lowered.includes(role)) continue
    // Business users go to their real workspace; without one they start at home.
    if (path === '/business') return companyId ? `/business/${companyId}` : '/app/home'
    return path
  }
  return '/app/home'
}

/** Only same-site paths are honoured as a return target. */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/auth')) return null
  return value
}
