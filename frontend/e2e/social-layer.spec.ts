import { test, expect, type Page } from '@playwright/test'
import { SEED_USERS, loginViaUI } from './utils/auth.js'

/** Explore: what is on around you, what people post, and the businesses. */

const tab = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' })

test.describe('Social Layer — Explore Page', () => {
  test('01 — Explore has its three tabs', async ({ page }) => {
    await page.goto('/explore')
    for (const name of ['Around you', 'Everyone', 'Businesses']) await expect(tab(page, name)).toBeVisible()
  })

  test('02 — a signed-in person can add a story', async ({ page }) => {
    await loginViaUI(page, SEED_USERS.customer.email, SEED_USERS.customer.password)
    await page.goto('/explore')
    await tab(page, 'Everyone').click()
    await expect(page.getByText('Your Story')).toBeVisible()
  })

  test('03 — Everyone shows posts or says there are none', async ({ page }) => {
    await page.goto('/explore')
    const feed = page.waitForResponse((r) => r.url().includes('/api/social/posts/feed'))
    await tab(page, 'Everyone').click()
    const answer = await feed
    expect(answer.status()).toBe(200)
    const [first] = (await answer.json()).data as Array<{ caption?: string | null }>
    if (!first) await expect(page.getByText('No posts here yet')).toBeVisible()
    else if (first.caption) await expect(page.getByText(first.caption.split('\n')[0]!.slice(0, 30)).first()).toBeVisible()
    await expect(page.getByText('Could not load feed')).toHaveCount(0)
  })

  test('04 — the tabs switch', async ({ page }) => {
    await page.goto('/explore')
    await tab(page, 'Businesses').click()
    await expect(tab(page, 'Businesses')).toHaveAttribute('aria-pressed', 'true')
    await tab(page, 'Around you').click()
    await expect(page.getByText('What is on in the next days.', { exact: false })).toBeVisible()
  })

  test('05 — the bottom menu is there', async ({ page }) => {
    await page.goto('/explore')
    for (const name of ['Home', 'Explore', 'Orders', 'Profile']) await expect(nav(page).getByRole('button', { name })).toBeVisible()
  })

  test('06 — a phone shows the tabs without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/explore')
    await expect(tab(page, 'Around you')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
})

test.describe('Console Error Check — Social Layer', () => {
  test('no critical console errors on explore page', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/explore', { waitUntil: 'networkidle' })
    expect(errors.filter((e) => !/status of (401|404)|net::ERR_/.test(e))).toEqual([])
  })
})
