import { expect, test } from '@playwright/test'
import { istDay, openDemo } from './helpers'

test('the start page lists my trips: the demo and a newly created one', async ({ page }) => {
  const demoPath = await openDemo(page)

  await page.goto('/')
  const list = page.getByRole('region', { name: 'Your trips' })
  await expect(list).toBeVisible()
  const demoRow = list.getByRole('link', { name: /Rajasthan Trip \(Demo\)/ }).first()
  await expect(demoRow).toBeVisible()
  await expect(demoRow).toContainText('Demo')
  await expect(demoRow).toContainText('Open')
  await expect(demoRow).toContainText('4 travellers')
  await expect(demoRow).toContainText('You’re owed ₹4,900')

  // create a second trip
  const name = `Goa ${Date.now()}`
  await page.getByLabel('Trip name').fill(name)
  await page.getByLabel('From').fill('Pune')
  await page.getByLabel('To', { exact: true }).fill('Goa')
  await page.getByLabel('Your name').fill('Tester')
  await page.getByLabel('Start date').fill(istDay(0))
  await page.getByLabel('End date').fill(istDay(-3))
  await page.getByRole('button', { name: 'Create trip' }).click()
  await page.waitForURL(/\/t\/[0-9a-f-]{36}/)
  const newPath = new URL(page.url()).pathname
  expect(newPath).not.toBe(demoPath)

  await page.goto('/')
  const newRow = list.getByRole('link', { name })
  await expect(newRow).toBeVisible()
  await expect(newRow).toContainText('1 traveller')
  await expect(newRow).toContainText('Settled')
  await expect(list.getByRole('link', { name: /Rajasthan Trip \(Demo\)/ }).first()).toBeVisible()

  // tapping a row opens that trip
  await newRow.click()
  await expect(page).toHaveURL(new RegExp(`${newPath}$`))
})

test('a visitor with no session sees no trips list and is not signed in by the start page', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await ctx.newPage()
  const signups: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/auth/v1/signup')) signups.push(r.url())
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /demo trip/i })).toBeVisible()
  await page.waitForTimeout(1_000)
  await expect(page.getByRole('region', { name: 'Your trips' })).toHaveCount(0)
  expect(signups).toEqual([])
  await ctx.close()
})

test('at 375 px the trips list stays inside the page gutter', async ({ page }) => {
  await openDemo(page)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto('/')
  const list = page.getByRole('region', { name: 'Your trips' })
  await expect(list).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  const card = await list.getByRole('link').first().boundingBox()
  const form = await page.getByRole('heading', { name: 'Create a trip' }).locator('xpath=ancestor::form').boundingBox()
  expect(card!.x + card!.width).toBeLessThanOrEqual(form!.x + form!.width + 0.5)
})
