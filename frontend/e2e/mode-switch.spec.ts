import { test, expect, type Page } from '@playwright/test'
import { SEED_USERS, type SeedUser } from './utils/auth.js'

async function signIn(page: Page, who: SeedUser) {
  await page.goto('/auth')
  await page.locator('input:not([type=password]):not([type=checkbox])').first().fill(SEED_USERS[who].email)
  await page.locator('input[type=password]').fill(SEED_USERS[who].password)
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))
}

test('a business owner moves between the two modes in one tap, also after a refresh', async ({ page }) => {
  await signIn(page, 'provider')
  await page.goto('/')
  const bar = page.getByRole('navigation', { name: 'Main' })

  await bar.getByRole('button', { name: 'Business' }).click()
  await expect(page.getByText('Business mode')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Business mode')).toBeVisible()
  await expect(bar.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')

  await page.getByRole('link', { name: 'Customer view' }).click()
  await expect(bar.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
})

test('somebody without a business has no door to the business pages', async ({ page }) => {
  await signIn(page, 'customer')
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Orders' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Business', exact: true })).toHaveCount(0)
})
