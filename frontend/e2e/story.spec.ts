import { test, expect, type Page } from '@playwright/test'
import { SEED_USERS } from './utils/auth.js'

// A 1x1 picture.
const PICTURE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

async function signIn(page: Page) {
  await page.goto('/auth')
  await page.locator('input:not([type=password]):not([type=checkbox])').first().fill(SEED_USERS.customer.email)
  await page.locator('input[type=password]').fill(SEED_USERS.customer.password)
  await page.locator('input[type=password]').press('Enter')
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'))
}

test('a person publishes a story, sees it and deletes it', async ({ page }) => {
  const words = `Story ${test.info().project.name} ${Math.random().toString(36).slice(2, 8)}`
  await signIn(page)
  await page.goto('/explorer')
  await page.getByRole('button', { name: 'Everyone' }).click()
  await page.getByRole('button', { name: 'Your Story' }).click()
  const composer = page.getByRole('dialog', { name: 'New story' })

  await composer.locator('input[type=file]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('no') })
  await expect(composer.getByRole('alert')).toContainText('Choose a photo')

  await composer.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PICTURE })
  await expect(composer.getByRole('img', { name: 'Your story' })).toBeVisible()
  await composer.getByLabel('Words (not required)').fill(words)
  await composer.getByRole('button', { name: 'Publish for 24 hours' }).click()
  await expect(composer).toBeHidden()

  await page.goto('/profile/posts')
  await page.getByRole('button', { name: 'Stories' }).click()
  const mine = page.getByRole('listitem').filter({ hasText: words })
  await expect(mine).toBeVisible()
  await mine.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('group', { name: 'Delete this story?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(words)).toHaveCount(0)
})
