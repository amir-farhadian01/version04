import { test, expect } from '@playwright/test'
import { SEED_USERS, loginViaUI, clearAuth, CLIENT_URL, API_BASE } from './utils/auth.js'

/**
 * AUTH-SESSION-001 — permanent browser regression (R1).
 *
 * Logout must let the best-effort POST /auth/logout COMPLETE before the SPA
 * leaves the page (no hard window.location unload), so the server revokes the
 * access token and clears the refresh cookie. A 500ms artificial delay on the
 * outgoing logout request aborts it if the page hard-navigates — the exact
 * failure reproduced by the manager harness /tmp/run001-customer-delayed-logout.cjs.
 *
 * Local disposable seed account only; no real accounts, no production targets,
 * no tokens are logged.
 */
test.describe('AUTH-SESSION-001 logout revocation', () => {
  test.afterEach(async ({ page }) => { await clearAuth(page) })

  test('delayed logout POST completes 200; old access 401; refresh cookie 401', async ({ page, request }) => {
    test.setTimeout(60_000)

    // ── Login as local seed customer via UI; capture the issued accessToken ──
    // Explicit awaited capture (no fire-and-forget listener): the response
    // promise is armed before the helper's click and the JSON body is awaited.
    const loginResponsePromise = page.waitForResponse(
      (r) => r.url().includes('/api/auth/login') && r.request().method() === 'POST' && r.status() === 200,
      { timeout: 20_000 },
    )
    await loginViaUI(page, SEED_USERS.customer.email, SEED_USERS.customer.password)
    const loginResponse = await loginResponsePromise
    const loginBody = (await loginResponse.json()) as { accessToken?: string }
    const accessToken = loginBody.accessToken
    expect(accessToken, 'login must issue an accessToken').toBeTruthy()

    // ── Open customer profile (Logout button lives here) ──
    await page.goto(`${CLIENT_URL}/app/profile`, { waitUntil: 'networkidle' })

    // ── Delay the outgoing logout dispatch by 500ms (slow server path) ──
    await page.route('**/api/auth/logout', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await route.continue()
    })

    // ── Click Logout: the in-flight POST must survive SPA navigation and hit 200 ──
    const logoutStatuses: number[] = []
    page.on('response', (r) => {
      if (r.url().includes('/api/auth/logout')) logoutStatuses.push(r.status())
    })
    const logoutOk = page.waitForResponse(
      (r) => r.url().includes('/api/auth/logout') && r.status() === 200,
      { timeout: 10_000 },
    )
    await page.getByRole('button', { name: 'Sign out', exact: true }).click()
    await logoutOk

    // ── SPA navigation only (a hard unload would have aborted the POST above) ──
    await page.waitForURL('**/auth/login**', { timeout: 10_000 })
    expect(logoutStatuses).toEqual([200])

    // ── Server must have revoked the old access token (blacklist) ──
    const me = await request.get(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    expect(me.status()).toBe(401)

    // ── Refresh cookie must no longer mint a session (page cookie jar via proxy) ──
    const refreshStatus = await page.evaluate(async () => {
      const res = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      return res.status
    })
    expect(refreshStatus).toBe(401)
  })
})
