/**
 * Google and Apple web sign-in helpers.
 *
 * Which buttons are available comes from GET /api/auth/providers, so adding the
 * client IDs on the server is enough; the web app never needs a rebuild.
 * Both providers open a popup and hand a token to our own backend, which
 * verifies it against the configured client IDs before signing anyone in.
 */

export interface AuthProviders {
  email: { enabled: boolean }
  google: { enabled: boolean; clientId: string | null }
  apple: { enabled: boolean; clientId: string | null; redirectUri: string | null }
}

export const NO_SOCIAL_PROVIDERS: AuthProviders = {
  email: { enabled: true },
  google: { enabled: false, clientId: null },
  apple: { enabled: false, clientId: null, redirectUri: null },
}

let providersPromise: Promise<AuthProviders> | null = null

export function fetchAuthProviders(): Promise<AuthProviders> {
  if (!providersPromise) {
    const base = import.meta.env.VITE_API_URL ?? '/api'
    providersPromise = fetch(`${base}/auth/providers`, { credentials: 'include' })
      .then(async (res) => (res.ok ? ((await res.json()) as AuthProviders) : NO_SOCIAL_PROVIDERS))
      .catch(() => NO_SOCIAL_PROVIDERS)
      .then((value) => {
        if (value === NO_SOCIAL_PROVIDERS) providersPromise = null // retry next time
        return value
      })
  }
  return providersPromise
}

/** Raised when the person closes the popup; the UI stays quiet for this one. */
export class SignInCancelled extends Error {
  constructor() {
    super('Sign-in was cancelled')
    this.name = 'SignInCancelled'
  }
}

const scriptLoads = new Map<string, Promise<void>>()

function loadScript(src: string): Promise<void> {
  const existing = scriptLoads.get(src)
  if (existing) return existing
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptLoads.delete(src)
      reject(new Error('Could not reach the sign-in service. Check your connection and try again.'))
    }
    document.head.appendChild(script)
  })
  scriptLoads.set(src, promise)
  return promise
}

// ── Google (Google Identity Services, OAuth token popup) ───────────────────────

interface GoogleTokenResponse {
  access_token?: string
  error?: string
  error_description?: string
}

interface GoogleTokenClient {
  requestAccessToken: (overrides?: { prompt?: string }) => void
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: GoogleTokenResponse) => void
            error_callback?: (error: { type?: string; message?: string }) => void
          }) => GoogleTokenClient
        }
      }
    }
    AppleID?: {
      auth: {
        init: (config: { clientId: string; scope: string; redirectURI: string; usePopup: boolean; state?: string }) => void
        signIn: () => Promise<AppleSignInResponse>
      }
    }
  }
}

export async function requestGoogleAccessToken(clientId: string): Promise<string> {
  await loadScript('https://accounts.google.com/gsi/client')
  const oauth2 = window.google?.accounts.oauth2
  if (!oauth2) throw new Error('Google sign-in is unavailable right now.')
  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (response) => {
        if (response.access_token) resolve(response.access_token)
        else if (response.error === 'access_denied') reject(new SignInCancelled())
        else reject(new Error(response.error_description || 'Google sign-in failed.'))
      },
      error_callback: (error) => {
        if (error?.type === 'popup_closed') reject(new SignInCancelled())
        else reject(new Error(error?.message || 'Google sign-in failed.'))
      },
    })
    client.requestAccessToken({ prompt: 'select_account' })
  })
}

// ── Apple (Sign in with Apple JS, popup mode) ──────────────────────────────────

interface AppleSignInResponse {
  authorization?: { id_token?: string }
  user?: { name?: { firstName?: string; lastName?: string } }
}

export interface AppleCredential {
  identityToken: string
  fullName?: { givenName?: string; familyName?: string }
}

export async function requestAppleCredential(clientId: string, redirectUri: string): Promise<AppleCredential> {
  await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
  const auth = window.AppleID?.auth
  if (!auth) throw new Error('Apple sign-in is unavailable right now.')
  auth.init({ clientId, scope: 'name email', redirectURI: redirectUri, usePopup: true })
  try {
    const response = await auth.signIn()
    const identityToken = response.authorization?.id_token
    if (!identityToken) throw new Error('Apple did not return a sign-in token.')
    const name = response.user?.name
    return {
      identityToken,
      fullName: name ? { givenName: name.firstName, familyName: name.lastName } : undefined,
    }
  } catch (err) {
    const code = (err as { error?: string })?.error
    if (code === 'popup_closed_by_user' || code === 'user_cancelled_authorize') throw new SignInCancelled()
    throw err instanceof Error ? err : new Error('Apple sign-in failed.')
  }
}
