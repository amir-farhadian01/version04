import { test, expect, type Page } from '@playwright/test'

/** The home page, "today near you": weather, gas, things to do and what is near. */

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, exact: typeof name === 'string' })

test.describe('Home — Today near you', () => {
  test('01 — Home page loads', async ({ page }) => {
    await page.goto('/')
    await expect(heading(page, 'Today near you')).toBeVisible()
    await page.screenshot({ path: 'screenshots/home-screen.png', fullPage: true })
  })

  test('02 — the gas and things-to-do parts are there', async ({ page }) => {
    await page.goto('/')
    await expect(heading(page, 'Gas')).toBeVisible()
    await expect(heading(page, /Things to do/)).toBeVisible()
  })

  test('03 — a part without data does not empty the page', async ({ page }) => {
    await page.route('**/api/home/today**', (route) => route.fulfill({ status: 500, json: { error: 'no' } }))
    await page.goto('/')
    await expect(page.getByText('Today did not load.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
    await expect(heading(page, 'What do you need done?')).toBeVisible()
  })

  test('04 — what is near: food, coffee, groceries', async ({ page }) => {
    await page.goto('/')
    await expect(heading(page, 'Near you')).toBeVisible()
    for (const name of ['Food', 'Coffee', 'Groceries']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
  })

  test('05 — the weather shows a temperature', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText(/^-?\d+°$/).first()).toBeVisible()
  })

  test('06 — a person can write what they need', async ({ page }) => {
    await page.goto('/')
    await expect(heading(page, 'What do you need done?')).toBeVisible()
  })

  test('07 — Bottom navigation is visible on home page', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    for (const name of ['Home', 'Explore', 'Request', 'Orders', 'Profile']) await expect(nav.getByRole('button', { name })).toBeVisible()
  })

  test('08 — Mobile viewport renders home screen correctly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/')
    await expect(heading(page, 'Today near you')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    await page.screenshot({ path: 'screenshots/home-screen-mobile.png', fullPage: true })
  })

  test('09 — Home page data is fetched from API (not hardcoded)', async ({ page }) => {
    const answer = page.waitForResponse((r) => r.url().includes('/api/home/today'))
    await page.goto('/')
    expect((await answer).status()).toBe(200)
  })
})

test.describe('Console Error Check — Home Intelligence', () => {
  test('no critical console errors on home page', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/', { waitUntil: 'networkidle' })
    expect(errors.filter((e) => !/status of (401|404)|net::ERR_/.test(e))).toEqual([])
  })
})
