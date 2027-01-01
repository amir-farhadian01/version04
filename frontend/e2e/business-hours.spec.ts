import { expect, test } from '@playwright/test'

// Needs the API with the sample data and SAMPLE_PASSWORD in the environment.
const password = process.env.SAMPLE_PASSWORD

test('an owner changes the closing time and it is still there after a reload', async ({ page }) => {
  test.skip(!password, 'SAMPLE_PASSWORD is not set')
  await page.goto('/auth')
  await page.locator('input:not([type=password]):not([type=checkbox])').first().fill('cleanhome@neighborly.local')
  await page.locator('input[type=password]').fill(password!)
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))
  const signedIn = await page.request.post('/api/auth/login', { data: { login: 'cleanhome@neighborly.local', password } })
  const mine = await page.request.get('/api/workspaces/me', { headers: { authorization: `Bearer ${(await signedIn.json()).accessToken}` } })
  await page.goto(`/business/${(await mine.json())[0].id}/details`)

  const closes = page.getByLabel('Closes').first()
  const next = (await closes.inputValue()) === '18:00' ? '18:30' : '18:00'
  await closes.fill(next)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Closes').first()).toHaveValue(next)
})
