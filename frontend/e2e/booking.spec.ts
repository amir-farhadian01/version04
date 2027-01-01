import { test, expect } from '@playwright/test'
import { authenticateViaApi } from './utils/auth.js'
import { samplePassword } from '../../scripts/lib/required-env.mjs'

const API = 'http://localhost:8080/api'
const CUSTOMER = 'sarah.j@testuser.com'
const BUSINESS = 'cleanhome@neighborly.local'

test('a customer books a package from the business page and the business can see the order', async ({ page, request }) => {
  const headers = async (email: string) => ({ Authorization: `Bearer ${(await authenticateViaApi(request, email, samplePassword())).token}` })
  const business = await headers(BUSINESS)
  const [workspace] = await (await request.get(`${API}/workspaces/me`, { headers: business })).json()
  const description = `Please come and help this week. Ref ${Date.now().toString(36).replace(/\d/g, (d) => 'abcdefghij'[Number(d)]!)}`
  // A business has no room twice in the same minute, so each run takes its own day and minute.
  const now = Date.now()
  const day = new Date(now + (20 + (now % 300)) * 86_400_000).toISOString().slice(0, 10)
  const time = `${String(9 + (Math.floor(now / 300) % 8)).padStart(2, '0')}:${String(Math.floor(now / 2400) % 60).padStart(2, '0')}`

  await page.goto('/auth')
  await page.locator('input:not([type=password]):not([type=checkbox])').first().fill(CUSTOMER)
  await page.locator('input[type=password]').fill(samplePassword())
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))

  await page.goto(`/biz/${workspace.id}`)
  await page.locator('a[href^="/order/new?packageId"]').first().click()
  await page.locator('textarea').fill(description)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.locator('input[placeholder^="123"]').fill('100 Yonge Street, Richmond Hill, ON L4C 1T1')
  await page.locator('input[type="datetime-local"]').fill(`${day}T${time}`)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Send order' }).click()
  await page.waitForURL(/\/orders\/[a-z0-9]+$/)
  const orderId = page.url().split('/').pop()!

  await page.getByRole('button', { name: 'Confirm booking' }).click()
  await expect(page.getByRole('button', { name: 'Confirm booking' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(description)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm booking' })).toHaveCount(0)

  const seen = await request.get(`${API}/orders/${orderId}`, { headers: business })
  expect(seen.status()).toBe(200)
  const order = await seen.json()
  expect(order.description).toBe(description)
  expect(order.status).toBe('contracted')
  // Times are entered and stored as Richmond Hill time, whatever zone the machine is in.
  expect(new Date(order.scheduledAt).toLocaleString('sv-SE', { timeZone: 'America/Toronto' })).toBe(`${day} ${time}:00`)
})
