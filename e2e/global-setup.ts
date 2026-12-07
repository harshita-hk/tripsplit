import { chromium, type FullConfig } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

export const AUTH_FILE = path.join(__dirname, '.auth', 'user.json')

/**
 * Signs in ONE anonymous user for the whole run and saves it as storage state.
 * Supabase rate-limits anonymous sign-ins per IP (30/hour by default), so tests must not each create a user.
 * Isolation still holds: every test opens its own demo-trip copy.
 */
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL as string
  const browser = await chromium.launch()
  const page = await browser.newPage({ baseURL })
  await page.goto('/')
  await page.getByRole('button', { name: /demo trip/i }).click()
  await page.waitForURL(/\/t\/[0-9a-f-]{36}/, { timeout: 60_000 })
  fs.mkdirSync(path.dirname(AUTH_FILE), { recursive: true })
  await page.context().storageState({ path: AUTH_FILE })
  await browser.close()
}
