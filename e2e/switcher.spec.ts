import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('trip switcher: switch to another trip, then start a new one', async ({ page }) => {
  const first = await openDemo(page)
  const second = await openDemo(page) // a second demo copy = a second trip
  expect(second).not.toBe(first)

  await page.goto(second)
  const trigger = page.getByRole('heading', { name: 'Rajasthan Trip (Demo)' }).getByRole('button')
  await trigger.click()

  // the current trip is ticked; the other one is a link to it
  const current = page.locator('[aria-current="true"]')
  await expect(current).toHaveCount(1)
  await expect(current).toHaveAttribute('href', second)
  const other = page.locator(`a[href="${first}"]`).filter({ visible: true })
  await expect(other).toBeVisible()
  await expect(other).toContainText(/Owed ₹4,900|Settled|Owe /)
  await other.click()
  await expect(page).toHaveURL(new RegExp(`${first}$`))

  // "+ New trip" leads to the start page
  await trigger.click()
  await page.getByText('New trip', { exact: true }).filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Create a trip' })).toBeVisible()
})

test('desktop side navigation also opens the switcher', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the side navigation only exists from lg up')
  const base = await openDemo(page)
  await page.goto(base)
  await page.getByRole('complementary').getByRole('button', { name: /Aman/ }).click()
  await expect(page.getByText('New trip', { exact: true })).toBeVisible()
  await expect(page.locator('[aria-current="true"]').filter({ visible: true })).toHaveAttribute('href', base)
})
