import { test, expect, type Page } from '@playwright/test'

/**
 * Light and dark: the app is blue and plain, and follows the phone or browser
 * until the person chooses. Colours come from the nh tokens in index.css.
 */

const LIGHT = 'rgb(255, 255, 255)'
const DARK = 'rgb(12, 18, 38)'
const body = (page: Page) => page.locator('body')
const token = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)

test.describe('Theme — light and dark', () => {
  test('01 — a light device gets the light colours', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(body(page)).toHaveCSS('background-color', LIGHT)
  })

  test('02 — a dark device gets the dark colours', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(body(page)).toHaveCSS('background-color', DARK)
  })

  test('03 — the colour tokens are defined', async ({ page }) => {
    await page.goto('/')
    for (const name of ['--c-bg', '--c-text', '--c-primary', '--c-raised', '--c-line']) expect(await token(page, name), name).not.toBe('')
  })

  for (const [number, path] of [['04', '/explorer'], ['05', '/auth/login']]) {
    test(`${number} — ${path} is dark on a dark device`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.goto(path!)
      await expect(body(page)).toHaveCSS('background-color', DARK)
    })
  }

  test('06 — the choice stays from page to page', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    for (const path of ['/', '/explorer', '/auth/login']) {
      await page.goto(path)
      await expect(body(page)).toHaveCSS('background-color', DARK)
    }
  })

  test('07 — a phone follows its own setting', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    await expect(body(page)).toHaveCSS('background-color', DARK)
  })

  test('no console errors on home page', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/', { waitUntil: 'networkidle' })
    expect(errors.filter((e) => !/status of (401|404)|net::ERR_/.test(e))).toEqual([])
  })
})
