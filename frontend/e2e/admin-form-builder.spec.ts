import { test, expect } from '@playwright/test'
import { loginAdminViaUI, ADMIN_URL } from './utils/auth.js'
import { sampleAdminPassword } from '../../scripts/lib/required-env.mjs'

test('the form builder is hidden: its address opens the dashboard', async ({ page }) => {
  await loginAdminViaUI(page, 'owner@neighborly.local', sampleAdminPassword())
  await page.goto(`${ADMIN_URL}/admin/services/any/form-builder`)
  await expect(page).toHaveURL(`${ADMIN_URL}/admin`)
})
