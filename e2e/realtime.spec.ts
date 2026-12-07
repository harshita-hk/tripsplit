import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('an expense added by A appears in B without a reload', async ({ browser, page }) => {
  const base = await openDemo(page)
  await page.goto(`${base}/people`)
  const readCode = async () => /invite code\s*([A-Z0-9]{6})/i.exec(await page.locator('body').innerText())?.[1]
  await expect.poll(readCode, { message: 'invite code is shown on the People page' }).toMatch(/^[A-Z0-9]{6}$/)
  const code = await readCode()

  // B: a separate browser context = a separate anonymous user
  const ctxB = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const b = await ctxB.newPage()
  try {
    await b.goto(`/join/${code}`)
    await b.getByRole('textbox').fill('Dev')
    await b.getByRole('button', { name: /^Join / }).click()
    await b.waitForURL(/\/t\/[0-9a-f-]{36}/)
    await b.goto(`${base}/expenses`)
    await expect(b.getByText('Dinner at Chokhi Dhani')).toBeVisible()

    // A adds an expense
    await page.goto(`${base}/expenses`)
    await page.getByRole('button', { name: /^Add( expense)?$/ }).first().click()
    await page.getByLabel('Amount').fill('250')
    await page.getByLabel('Title').fill('Realtime chai')
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(page.getByText('Realtime chai').first()).toBeVisible()

    // B sees it with no navigation or reload
    await expect(b.getByText('Realtime chai')).toBeVisible({ timeout: 5_000 })
  } finally {
    await ctxB.close()
  }
})
