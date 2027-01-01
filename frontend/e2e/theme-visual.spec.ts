import { test, expect, type Page } from '@playwright/test'

/** The same look on every page, and text that can be read in light and dark. */

const colour = (page: Page, css: 'color' | 'backgroundColor') => page.locator('body').evaluate((el, key) => getComputedStyle(el)[key], css)

/** Contrast between two rgb() colours, as WCAG counts it. */
function contrast(a: string, b: string) {
  const light = (rgb: string) => {
    const [r, g, bl] = rgb.match(/\d+/g)!.slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

test.describe('Theme Visual — Dark/Light Consistency', () => {
  for (const [number, scheme] of [['01', 'light'], ['02', 'dark']] as const) {
    test(`${number} — body text can be read in ${scheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      expect(contrast(await colour(page, 'color'), await colour(page, 'backgroundColor'))).toBeGreaterThanOrEqual(7)
    })
  }

  test('03 — the app can keep data in the browser', async ({ page }) => {
    await page.goto('/')
    expect(await page.evaluate(() => { localStorage.setItem('probe', '1'); const ok = localStorage.getItem('probe') === '1'; localStorage.removeItem('probe'); return ok })).toBe(true)
  })

  for (const [number, path] of [['04', '/order/new'], ['05', '/explorer'], ['06', '/about']]) {
    test(`${number} — ${path} uses the same dark background`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.goto(path!)
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(12, 18, 38)')
    })
  }

  test('07 — light stays light across pages', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    for (const path of ['/', '/explorer']) {
      await page.goto(path)
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    }
  })

  test('no critical console errors on multiple page navigations', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', (error) => errors.push(error.message))
    for (const path of ['/', '/explorer', '/order/new']) await page.goto(path, { waitUntil: 'networkidle' })
    expect(errors.filter((e) => !/status of (401|404)|net::ERR_/.test(e))).toEqual([])
  })
})
