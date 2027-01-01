import { test, expect } from '@playwright/test'
import { loginAdminViaUI, ADMIN_URL, API_BASE } from './utils/auth.js'
import { sampleAdminPassword } from '../../scripts/lib/required-env.mjs'

const OWNER = 'owner@neighborly.local'

test('the owner writes a question by hand, saves it and publishes it for a service', async ({ page, request }) => {
  const services = await (await request.get(`${API_BASE}/service-catalog`)).json()
  // The last one of the list: the published question stays in the test database.
  const service = (services.data ?? services.items ?? services).at(-1)

  await loginAdminViaUI(page, OWNER, sampleAdminPassword())
  await page.goto(`${ADMIN_URL}/admin/services/${service.id}/form-builder`)
  await expect(page.getByRole('heading', { name: service.name })).toBeVisible()

  await page.getByRole('button', { name: 'Add Field' }).click()
  await page.getByRole('button', { name: 'Save Draft' }).click()
  await expect(page.getByText('Draft saved')).toBeVisible()
  await page.getByRole('button', { name: 'Publish Template' }).click()
  await expect(page.getByText('Template published!')).toBeVisible()

  // The order form of customers reads the published version.
  const shown = await (await request.get(`${API_BASE}/service-catalog/${service.id}/form-template`)).json()
  expect(shown.data.source).toBe('versioned_template')
  expect(shown.data.schema.length).toBeGreaterThan(0)
})
