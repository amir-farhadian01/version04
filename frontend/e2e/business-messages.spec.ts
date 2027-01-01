import { test, expect, type Page } from '@playwright/test'
import { authenticateViaApi, loginViaUI, SEED_USERS, API_BASE } from './utils/auth.js'

/**
 * The business's requests from the app (/business/:id/messages): a real sign-in
 * of the sample business, with the orders answered by the test.
 */

const order = (id: string, status: string, service: string, extra: object = {}) => ({
  id, status, description: `About ${service}`, serviceCatalog: { name: service }, customer: { displayName: 'Sam Customer' },
  budget: 20000, matchedSummary: null, scheduledAt: '2030-01-08T15:00:00.000Z', scheduleFlexibility: 'specific',
  address: '100 Yonge Street, Richmond Hill', invitationStatus: null, ...extra,
})
const price = { package: { name: 'Standard package', finalPrice: 90, currency: 'CAD' } }

const BY_TAB = {
  open: [order('order-biz-1', 'matching', 'Plumbing', { invitationStatus: 'invited', matchingExpiresAt: '2030-01-07T15:00:00.000Z' })],
  done: [order('order-biz-2', 'completed', 'Painting', { matchedSummary: price })],
  off: [order('order-biz-3', 'cancelled', 'Cleaning', { matchedSummary: price, cancelledBy: 'customer', cancelReason: 'Plans changed' })],
}

let workspaceId = ''

async function answer(page: Page, tabs: typeof BY_TAB | null, calls: string[] = []) {
  await page.route('**/api/orders/provider/me**', async (route) => {
    const asked = new URL(route.request().url()).searchParams.toString()
    calls.push(asked)
    if (!tabs) return route.fulfill({ status: 500, json: { error: 'no' } })
    const items = asked.includes('completed') ? tabs.done : asked.includes('cancelled') ? tabs.off : tabs.open
    await route.fulfill({ json: { items, total: items.length, page: 1, pageSize: 50 } })
  })
}

async function open(page: Page, tabs: typeof BY_TAB | null = BY_TAB, calls: string[] = []) {
  await loginViaUI(page, SEED_USERS.provider.email, SEED_USERS.provider.password)
  await answer(page, tabs, calls)
  await page.goto(`/business/${workspaceId}/messages`)
  await expect(page.getByRole('heading', { name: 'Requests from the app' })).toBeVisible()
}

const tab = (page: Page, name: 'Open' | 'Done' | 'Cancelled') => page.getByRole('tab', { name }).or(page.getByRole('button', { name, exact: true }))

test.describe('Business requests', () => {
  test.beforeAll(async ({ request }) => {
    const { token } = await authenticateViaApi(request, SEED_USERS.provider.email, SEED_USERS.provider.password)
    const mine = await (await request.get(`${API_BASE}/workspaces/me`, { headers: { Authorization: `Bearer ${token}` } })).json()
    workspaceId = mine[0].id
  })

  test('01 — the page has three tabs', async ({ page }) => {
    await open(page)
    for (const name of ['Open', 'Done', 'Cancelled'] as const) await expect(tab(page, name)).toBeVisible()
  })

  test('02 — an open request shows the job and can be accepted or declined', async ({ page }) => {
    await open(page)
    await expect(page.getByText('About Plumbing')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Decline' })).toBeVisible()
  })

  test('03 — cancelled requests say who cancelled and why', async ({ page }) => {
    await open(page)
    await tab(page, 'Cancelled').click()
    await expect(page.getByText('This order was cancelled by the customer.')).toBeVisible()
    await expect(page.getByText('Plans changed')).toBeVisible()
    await expect(page.getByRole('link', { name: /booking/i })).toHaveAttribute('href', '/orders/order-biz-3')
  })

  test('04 — finished jobs show their price', async ({ page }) => {
    await open(page)
    await tab(page, 'Done').click()
    await expect(page.getByText('Standard package')).toBeVisible()
    await expect(page.getByText('$90.00')).toBeVisible()
  })

  test('05 — changing tab asks for that list', async ({ page }) => {
    const calls: string[] = []
    await open(page, BY_TAB, calls)
    await tab(page, 'Done').click()
    await expect(page.getByText('Standard package')).toBeVisible()
    await tab(page, 'Open').click()
    await expect(page.getByText('About Plumbing')).toBeVisible()
    expect(calls.some((asked) => asked.includes('completed'))).toBe(true)
  })

  test('06 — no requests: says so', async ({ page }) => {
    await open(page, { open: [], done: [], off: [] })
    await expect(page.getByText('No open requests')).toBeVisible()
  })

  test('07 — Look again loads again', async ({ page }) => {
    const calls: string[] = []
    await open(page, BY_TAB, calls)
    await expect(page.getByText('About Plumbing')).toBeVisible()
    const before = calls.length
    await page.getByRole('button', { name: 'Look again' }).click()
    await expect.poll(() => calls.length).toBeGreaterThan(before)
  })

  test('08 — on a phone the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await open(page)
    await expect(page.getByText('About Plumbing')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('no console errors on the requests page', async ({ page }) => {
    const errors: string[] = []
    await open(page)
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.reload()
    await expect(page.getByText('About Plumbing')).toBeVisible()
    expect(errors).toEqual([])
  })
})
