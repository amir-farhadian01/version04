import { test, expect, type Page } from '@playwright/test'
import { SEED_USERS, loginViaUI } from './utils/auth.js'

/**
 * The customer's list of orders (/app/orders): a real sign-in, with the orders
 * answered by the test so that every state is on the page.
 */

const order = (id: string, status: string, name: string, extra: object = {}) => ({
  id, status, phase: 'order', createdAt: new Date(Date.now() - 86_400_000).toISOString(), updatedAt: new Date().toISOString(),
  scheduledAt: '2030-01-08T15:00:00.000Z', scheduleFlexibility: 'specific', serviceCatalog: { id: 'c', name, breadcrumb: [] },
  matchedSummary: null, payment: null, review: null, ...extra,
})

const booked = (name: string, finalPrice: number) => ({
  provider: { id: 'p', displayName: 'Provider', firstName: 'Pat', lastName: 'Provider', avatarUrl: null },
  workspace: { id: 'w', name },
  package: { id: 'k', name: 'Package', finalPrice, currency: 'CAD' },
})

const ACTIVE = [
  order('order-001', 'matching', 'Plumbing Repair'),
  order('order-002', 'in_progress', 'Electrical Wiring', {
    matchedSummary: booked('Wiring Workshop', 150),
    payment: { amount: 12345, status: 'CAPTURED', escrowReleaseAt: '2030-01-15T15:00:00.000Z' },
  }),
  order('order-004', 'matched', 'Lawn Care', { matchedSummary: booked('Green Yard', 60) }),
]
const PAST = [order('order-003', 'completed', 'AC Maintenance', { matchedSummary: booked('Cool Air', 80), payment: { amount: 8000, status: 'CAPTURED', escrowReleaseAt: null } })]

async function answer(page: Page, active = ACTIVE, past = PAST, status = 200) {
  await page.route('**/api/orders/me**', async (route) => {
    const isPast = new URL(route.request().url()).search.includes('completed')
    const items = isPast ? past : active
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { items, total: items.length, page: 1, pageSize: 100 } : { error: 'no' }) })
  })
}

async function open(page: Page, ...args: [typeof ACTIVE?, typeof PAST?, number?]) {
  await loginViaUI(page, SEED_USERS.customer.email, SEED_USERS.customer.password)
  await answer(page, ...args)
  await page.goto('/app/orders')
}

const card = (page: Page, id: string) => page.locator(`a[href="/orders/${id}"]`)

test.describe('Customer orders list', () => {
  test('01 — heading and the two sections', async ({ page }) => {
    await open(page)
    await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Active (3)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Past orders' })).toBeVisible()
  })

  test('02 — an order that is looking for a business shows its service and state', async ({ page }) => {
    await open(page)
    await expect(card(page, 'order-001')).toContainText('Plumbing Repair')
    await expect(card(page, 'order-001')).toContainText('Finding a business')
  })

  test('03 — a running order shows business, price and payment', async ({ page }) => {
    await open(page)
    await expect(card(page, 'order-002')).toContainText('Wiring Workshop')
    await expect(card(page, 'order-002')).toContainText('$150.00')
    await expect(card(page, 'order-002')).toContainText('In progress')
    await expect(card(page, 'order-002')).toContainText('Payment')
    await expect(card(page, 'order-002')).toContainText('$123.45')
    await expect(card(page, 'order-002')).toContainText('January 15, 2030')
    await expect(card(page, 'order-002')).toContainText('Received')
  })

  test('04 — a finished order is short: business and no payment line', async ({ page }) => {
    await open(page)
    await expect(card(page, 'order-003')).toContainText('AC Maintenance')
    await expect(card(page, 'order-003')).toContainText('Completed')
    await expect(card(page, 'order-003')).toContainText('Cool Air')
    await expect(card(page, 'order-003')).not.toContainText('Payment')
  })

  test('05 — an order that waits for the customer says to open it', async ({ page }) => {
    await open(page)
    await expect(card(page, 'order-004')).toContainText('Open it to')
    await expect(card(page, 'order-001')).not.toContainText('Open it to')
  })

  test('06 — a card opens its order', async ({ page }) => {
    await open(page)
    await card(page, 'order-001').click()
    await expect(page).toHaveURL(/\/orders\/order-001$/)
  })

  test('07 — no orders: says so and offers the services', async ({ page }) => {
    await open(page, [], [])
    await expect(page.getByRole('heading', { name: 'No orders yet' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Request a job' })).toHaveAttribute('href', '/request')
  })

  test('08 — a failed load offers to try again', async ({ page }) => {
    await open(page, [], [], 500)
    await expect(page.getByText('Failed to load orders')).toBeVisible()
    await page.unroute('**/api/orders/me**')
    await answer(page)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(card(page, 'order-001')).toBeVisible()
  })

  test('09 — on a phone the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await open(page)
    await expect(card(page, 'order-001')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })

  test('10 — shows that it is loading', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.customer.email, SEED_USERS.customer.password)
    let release = () => {}
    const held = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/api/orders/me**', async (route) => { await held; await route.fulfill({ json: { items: [], total: 0 } }) })
    await page.goto('/app/orders')
    await expect(page.getByRole('status').filter({ hasText: 'Loading...' })).toBeVisible()
    release()
    await expect(page.getByRole('heading', { name: 'No orders yet' })).toBeVisible()
  })

  test('no console errors on the orders page', async ({ page }) => {
    const errors: string[] = []
    await open(page)
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.reload()
    await expect(card(page, 'order-001')).toBeVisible()
    expect(errors).toEqual([])
  })
})
