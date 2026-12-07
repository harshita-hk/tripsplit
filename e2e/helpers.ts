import { expect, type Page } from '@playwright/test'

/** Opens a fresh, isolated copy of the Rajasthan demo trip and returns its base URL path (/t/<id>). */
export async function openDemo(page: Page): Promise<string> {
  await page.goto('/')
  await page.getByRole('button', { name: /demo trip/i }).click()
  await page.waitForURL(/\/t\/[0-9a-f-]{36}/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { name: 'Rajasthan Trip (Demo)' })).toBeVisible()
  return new URL(page.url()).pathname
}

/** Today in Asia/Kolkata minus `daysAgo`, as YYYY-MM-DD. */
export function istDay(daysAgo = 0): string {
  const ms = Date.now() + 330 * 60_000 - daysAgo * 86_400_000
  return new Date(ms).toISOString().slice(0, 10)
}
