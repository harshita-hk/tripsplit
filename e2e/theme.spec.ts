import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('dark mode toggles the html class and pages load without console errors', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`))

  const base = await openDemo(page)

  await page.getByRole('button', { name: 'Change theme' }).first().click()
  await page.getByRole('menuitem', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Change theme' }).first().click()
  await page.getByRole('menuitem', { name: 'Light' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Change theme' }).first().click()
  await page.getByRole('menuitem', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)

  for (const path of ['', '/route', '/expenses', '/people', '/summary', '/settle']) {
    await page.goto(`${base}${path}`)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('main')).toBeVisible()
    await expect(page.locator('html')).toHaveClass(/dark/) // theme persists across pages
  }
  expect(problems).toEqual([])
})
