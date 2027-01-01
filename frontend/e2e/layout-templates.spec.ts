import { test, expect, type Page } from '@playwright/test'

/** The frame of the app: full width, no sideways scroll, one font, sign-in guard. */

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const heading = (page: Page) => page.getByRole('heading', { name: 'Today near you' })

function watch(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error' && !/status of (401|404)|net::ERR_/.test(message.text())) errors.push(message.text()) })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

test.describe('Layout', () => {
  test('the home page uses the whole desktop window without sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await expect(heading(page)).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })

  test('a guest has a way to sign in from the home page', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible()
  })

  test('a private page sends a guest to sign-in', async ({ page }) => {
    await page.goto('/app/orders')
    await page.waitForURL('**/auth/login**')
    await expect(page.locator('input[autocomplete="username"]')).toBeVisible()
  })

  test('body uses Plus Jakarta Sans', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('body')).toHaveCSS('font-family', /Plus Jakarta Sans/)
  })

  test('headings use the same font', async ({ page }) => {
    await page.goto('/')
    await expect(heading(page)).toHaveCSS('font-family', /Plus Jakarta Sans/)
  })

  test('sign-in follows a dark device', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/auth/login')
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(12, 18, 38)')
  })
})

test.describe('Mobile Viewport (375px)', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  for (const path of ['/', '/explorer', '/auth/login', '/auth/register']) {
    test(`${path} fits the phone`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' })
      expect(await sideways(page)).toBeLessThanOrEqual(0)
    })
  }

  test('the home page scrolls to its last link', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    const last = page.getByRole('link', { name: 'Privacy' })
    // By the wheel, as a person does: a page that cannot be scrolled stays where it is.
    await page.mouse.move(180, 400)
    await expect.poll(async () => { await page.mouse.wheel(0, 2000); return last.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight) }).toBe(true)
    await expect(last).toBeInViewport()
  })
})

test.describe('Console Error Check', () => {
  for (const path of ['/', '/auth/login']) {
    test(`no console errors on ${path}`, async ({ page }) => {
      const errors = watch(page)
      await page.goto(path, { waitUntil: 'networkidle' })
      expect(errors).toEqual([])
    })
  }
})

test.describe('Screenshots', () => {
  for (const [name, path, width] of [['home-page', '/', 1280], ['login-page', '/auth/login', 1280], ['home-page-mobile', '/', 375]] as const) {
    test(`${name} screenshot`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 })
      await page.goto(path, { waitUntil: 'networkidle' })
      await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true })
    })
  }
})
