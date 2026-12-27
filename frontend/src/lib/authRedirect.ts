/**
 * Where a person lands after signing in, by role. The admin console is a separate
 * app (port 9090), so admins land on the business dashboard this app does serve.
 */
const ROLE_REDIRECTS: Array<[string, string]> = [
  ['platform_admin', '/dashboard'],
  ['admin', '/dashboard'],
  ['business_owner', '/business'],
  ['solo_provider', '/business'],
  ['provider', '/business'],
  ['owner', '/business'],
  ['employee', '/business'],
  ['staff', '/business'],
  ['customer', '/app/home'],
]

export function resolveRedirect(roles: string[] | undefined, companyId?: string | null): string {
  const lowered = (roles ?? []).map((role) => role.toLowerCase())
  for (const [role, path] of ROLE_REDIRECTS) {
    if (!lowered.includes(role)) continue
    // Business users go to their real workspace; without one they start at home.
    if (path === '/business') return companyId ? `/business/${companyId}` : '/dashboard'
    return path
  }
  return '/app/home'
}

/** The sign-in page, with the page to come back to. Home needs none: it depends on the role. */
export function signInPath({ pathname, search }: { pathname: string; search: string }): string {
  if (pathname === '/' || pathname === '/home') return '/auth/login'
  return `/auth/login?next=${encodeURIComponent(pathname + search)}`
}

/** The page to come back to after signing in, from the address or from the router state. */
export function returnPath(search: string, state?: unknown): string | null {
  const params = new URLSearchParams(search)
  const from = (state as { from?: unknown } | null | undefined)?.from
  return safeNextPath(params.get('next')) ?? safeNextPath(params.get('returnTo')) ?? safeNextPath(typeof from === 'string' ? from : null)
}

/** Another sign-in page that still knows the page to come back to. */
export function authPagePath(page: 'login' | 'register' | 'forgot-password', next: string | null): string {
  return `/auth/${page}${next ? `?next=${encodeURIComponent(next)}` : ''}`
}

/** Only same-site paths are honoured as a return target. */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/auth')) return null
  // Backslashes and control characters can turn a path into another origin in some browsers.
  if (value.includes('\\') || [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)) return null
  return value
}
