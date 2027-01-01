import { test, expect } from '@playwright/test'
import { samplePassword } from '../../scripts/lib/required-env.mjs'

const API = 'http://localhost:8080/api'

test('a changed password shuts out the old one and every other device', async ({ page, playwright }) => {
  const stamp = `${Date.now()}`.slice(-7)
  const email = `account${stamp}${test.info().project.name.length}@neighborly.local`
  const password = samplePassword()
  const next = `${password}Nx7`
  // Two devices: each has its own cookies.
  const phone = await playwright.request.newContext()
  const laptop = await playwright.request.newContext()
  const made = await phone.post(`${API}/auth/register`, { data: { email, password, firstName: 'Ada', lastName: 'Test', phone: `+1647${stamp}` } })
  expect(made.status()).toBe(201)
  const other = await (await laptop.post(`${API}/auth/login`, { data: { login: email, password } })).json()

  await page.goto('/auth')
  const name = page.locator('input:not([type=password]):not([type=checkbox])').first()
  await name.fill(email)
  await page.locator('input[type=password]').fill(`${password}wrong`)
  await page.locator('input[type=password]').press('Enter')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(name, 'the typed address stays after a mistake').toHaveValue(email)

  const mine = await (await phone.post(`${API}/auth/login`, { data: { login: email, password } })).json()
  const changed = await phone.put(`${API}/auth/me/password`, {
    headers: { Authorization: `Bearer ${mine.accessToken}` }, data: { currentPassword: password, newPassword: next },
  })
  expect(changed.status()).toBe(200)

  expect((await laptop.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${other.accessToken}` } })).status()).toBe(401)
  expect((await laptop.post(`${API}/auth/refresh`)).status()).toBe(401)
  expect((await laptop.post(`${API}/auth/login`, { data: { login: email, password } })).status()).toBe(401)
  expect((await phone.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${(await changed.json()).accessToken}` } })).status()).toBe(200)

  await page.locator('input[type=password]').fill(next)
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))
  await page.goto('/app/profile')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.waitForURL(/\/auth/)
  await page.goto('/app/profile')
  await expect(page).toHaveURL(/\/auth/)
})
