import { test, expect, type Browser, type Page } from '@playwright/test'
import { authenticateViaApi, CLIENT_URL } from './utils/auth.js'
import { samplePassword } from '../../scripts/lib/required-env.mjs'

const API = 'http://localhost:8080/api'
const CUSTOMER = 'sarah.j@testuser.com'
const BUSINESS = 'cleanhome@neighborly.local'
const OTHER_BUSINESS = 'canagas@neighborly.local'

async function person(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext({ baseURL: CLIENT_URL })).newPage()
  await page.goto('/auth')
  await page.locator('input:not([type=password]):not([type=checkbox])').first().fill(email)
  await page.locator('input[type=password]').fill(samplePassword())
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))
  return page
}

test('a customer and the booked business talk about one order from their message lists', async ({ browser, request }) => {
  const customerAuth = await authenticateViaApi(request, CUSTOMER, samplePassword())
  const headers = (token: string) => ({ Authorization: `Bearer ${token}` })
  const orders = await (await request.get(`${API}/orders/me?pageSize=50`, { headers: headers(customerAuth.token) })).json()
  const order = orders.items.find((item: { status: string }) => item.status === 'in_progress')
  expect(order, 'the seed has an order in progress').toBeTruthy()
  const question = `When will you come? Ref ${Date.now().toString(36).replace(/\d/g, (d) => "abcdefghij"[Number(d)]!)}`

  const customer = await person(browser, CUSTOMER)
  await customer.goto(`/orders/${order.id}?tab=chat`)
  await customer.getByPlaceholder(/message/i).first().fill(question)
  await customer.getByRole('button', { name: /send/i }).first().click()
  await expect(customer.getByText(question)).toBeVisible()

  const business = await person(browser, BUSINESS)
  await business.goto('/')
  await business.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Business' }).click()
  await business.getByRole('link', { name: /^Messages, \d+ new$/ }).click()
  await expect(business.getByText(question)).toBeVisible()
  await expect(business.getByText(/^\d+ new$/).first()).toBeVisible()
  await business.getByText(question).click()
  await business.getByPlaceholder(/message/i).first().fill('Tomorrow at nine.')
  await business.getByRole('button', { name: /send/i }).first().click()
  await expect(business.getByText('Tomorrow at nine.').first()).toBeVisible()

  await customer.goto('/')
  await customer.getByRole('link', { name: /^Messages, \d+ new$/ }).click()
  await customer.getByText('Tomorrow at nine.').first().click()
  // The chat is open (and so read) when the business's answer shows in it.
  await expect(customer.getByPlaceholder(/message/i).first()).toBeVisible()
  await expect(customer.getByText('Tomorrow at nine.').first()).toBeVisible()
  await customer.goto('/app/messages')
  await expect(customer.getByText('Tomorrow at nine.').first()).toBeVisible()
  await expect(customer.getByText(/^\d+ new$/)).toHaveCount(0)

  // Another business gets neither the list of this one nor the chat.
  const other = await authenticateViaApi(request, OTHER_BUSINESS, samplePassword())
  const mine = await (await request.get(`${API}/workspaces/me`, { headers: headers((await authenticateViaApi(request, BUSINESS, samplePassword())).token) })).json()
  expect((await request.get(`${API}/chat/inbox?workspaceId=${mine[0].id}`, { headers: headers(other.token) })).status()).toBe(403)
  expect((await request.get(`${API}/orders/${order.id}/chat/thread`, { headers: headers(other.token) })).status()).toBe(403)
})
