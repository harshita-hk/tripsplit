import { expect, test, type Page } from '@playwright/test'
import { istDay, openDemo } from './helpers'

async function openAddSheet(page: Page, base: string) {
  await page.goto(`${base}/expenses`)
  await page.getByRole('button', { name: /^Add( expense)?$/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Add expense' })).toBeVisible()
}

test('late joiner is not preselected for a Day 2 expense; admin can still include them', async ({ page }) => {
  const base = await openDemo(page)
  await openAddSheet(page, base)

  // demo starts today-5, so Day 2 is today-4; Neha joined on Day 4
  await page.getByLabel(/^Date/).fill(istDay(4))
  const neha = page.getByRole('checkbox', { name: 'Include Neha' })
  await expect(neha).not.toBeChecked()
  await expect(page.getByText('joined Day 4').first()).toBeVisible()
  for (const name of ['Aman', 'Riya', 'Karan']) {
    await expect(page.getByRole('checkbox', { name: `Include ${name}` })).toBeChecked()
  }

  // Day 4 or later: she is preselected
  await page.getByLabel(/^Date/).fill(istDay(2))
  await expect(neha).toBeChecked()
})

test('₹100 split equally among 3 previews 33.34 / 33.33 / 33.33', async ({ page }) => {
  const base = await openDemo(page)
  await openAddSheet(page, base)

  await page.getByLabel('Amount').fill('100')
  await page.getByLabel(/^Date/).fill(istDay(4)) // Neha excluded → Aman, Riya, Karan
  await expect(page.getByText('₹33.34', { exact: true })).toHaveCount(1)
  await expect(page.getByText('₹33.33', { exact: true })).toHaveCount(2)

  await page.getByLabel('Title').fill('Chai')
  await page.getByRole('button', { name: 'Save expense' }).click()
  await expect(page.getByText('Chai').first()).toBeVisible()
})

test('exact split: Save stays disabled until the remainder is zero', async ({ page }) => {
  const base = await openDemo(page)
  await openAddSheet(page, base)

  await page.getByLabel('Amount').fill('100')
  await page.getByLabel('Title').fill('Exact lunch')
  await page.getByLabel(/^Date/).fill(istDay(4))
  await page.getByRole('tab', { name: 'exact' }).click()

  const save = page.getByRole('button', { name: 'Save expense' })
  await expect(save).toBeDisabled()

  const status = page.getByRole('status')
  await expect(status).toContainText('₹100 left to assign')
  await page.getByLabel("Aman's share").fill('60')
  await page.getByLabel("Riya's share").fill('30')
  await expect(status).toContainText('₹10 left to assign')
  await expect(save).toBeDisabled()
  await page.getByLabel("Karan's share").fill('11')
  await expect(status).toContainText('₹1 over the total')
  await expect(save).toBeDisabled()
  await page.getByLabel("Karan's share").fill('10')
  await expect(status).toContainText('Shares match the total')
  await expect(save).toBeEnabled()
  await save.click()
  await expect(page.getByText('Exact lunch').first()).toBeVisible()
})
