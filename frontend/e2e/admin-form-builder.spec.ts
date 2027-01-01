import { test, expect } from '@playwright/test'
import { authenticateViaApi, loginAdminViaUI, loginViaUI, ADMIN_URL, API_BASE } from './utils/auth.js'
import { sampleAdminPassword, samplePassword } from '../../scripts/lib/required-env.mjs'

test('a question the owner publishes is asked when a customer orders that service', async ({ page, browser, request }) => {
  const business = await authenticateViaApi(request, 'cleanhome@neighborly.local', samplePassword())
  const headers = { Authorization: `Bearer ${business.token}` }
  const [workspace] = await (await request.get(`${API_BASE}/workspaces/me`, { headers })).json()

  // The package link of the business page says which service the order is for.
  const customerPage = await (await browser.newContext()).newPage()
  await loginViaUI(customerPage, 'sarah.j@testuser.com', samplePassword())
  await customerPage.goto(`/biz/${workspace.id}`)
  const orderLink = await customerPage.locator('a[href^="/order/new?packageId"]').first().getAttribute('href')
  const packageId = new URL(orderLink!, 'http://localhost').searchParams.get('packageId')!
  const asked = customerPage.waitForResponse((res) => /\/service-catalog\/[^/]+\/schema/.test(res.url()))
  await customerPage.goto(orderLink!)
  const serviceId = (await asked).url().match(/service-catalog\/([^/]+)\/schema/)![1]!
  expect(packageId).toBeTruthy()

  const question = `How big is the room? ${Date.now().toString(36)}`
  await loginAdminViaUI(page, 'owner@neighborly.local', sampleAdminPassword())
  await page.goto(`${ADMIN_URL}/admin/services/${serviceId}/form-builder`)
  await page.getByRole('button', { name: 'Add question' }).click()
  await page.getByLabel(/^Question \d+$/).last().fill(question)
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByRole('status')).toContainText('Draft saved')
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status')).toContainText('Published')

  await customerPage.reload()
  await expect(customerPage.getByLabel(question)).toBeVisible()

  // Take the question away again, so that other tests order this service as before.
  await page.getByRole('button', { name: 'Remove question' }).last().click()
  await page.getByRole('button', { name: 'Publish' }).click()
  await expect(page.getByRole('status')).toContainText('Published')
  await customerPage.reload()
  await expect(customerPage.getByLabel(question)).toBeHidden()
})

test('the menu leads to the questions of every service', async ({ page }) => {
  await loginAdminViaUI(page, 'owner@neighborly.local', sampleAdminPassword())
  await page.goto(`${ADMIN_URL}/admin/service-forms`)
  await page.locator('ul a[href$="/form-builder"]').first().click()
  await expect(page.getByRole('button', { name: 'Add question' })).toBeVisible()
})
