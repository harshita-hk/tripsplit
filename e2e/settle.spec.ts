import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

const row = (page: Page, text: string) => page.getByRole('listitem').filter({ hasText: text })

async function markReceived(page: Page, name: string, amount: string) {
  await row(page, `${name} pays you ${amount}`).getByRole('button', { name: 'Mark received' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(`Mark ${amount} from ${name} to Aman as paid?`)
  await dialog.getByRole('button', { name: 'Mark as paid' }).click()
  await expect(dialog).toBeHidden()
}

test('Settle up marks a payment received, undoes it and finishes all square', async ({ page }) => {
  const base = await openDemo(page)
  await page.getByRole('main').getByRole('link', { name: 'Settle up' }).click()
  await page.waitForURL(`**${base}/settle`)

  await expect(page.getByRole('heading', { name: 'Your payments' })).toBeVisible()
  for (const text of ['Karan pays you ₹2,900', 'Riya pays you ₹1,700', 'Neha pays you ₹300']) {
    await expect(page.getByText(text, { exact: true })).toBeVisible()
  }
  await expect(page.getByText('0 of 3 settled')).toBeVisible()

  await markReceived(page, 'Karan', '₹2,900')
  await expect(page.getByText('1 of 3 settled')).toBeVisible()
  const done = row(page, 'Karan paid you ₹2,900')
  await expect(done).toContainText('Paid')

  await done.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('0 of 3 settled')).toBeVisible()
  await expect(page.getByText('Karan pays you ₹2,900', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'How we worked this out' }).click()
  await expect(page.getByRole('heading', { name: 'Paid vs consumed' })).toBeVisible()

  await markReceived(page, 'Karan', '₹2,900')
  await markReceived(page, 'Riya', '₹1,700')
  await markReceived(page, 'Neha', '₹300')
  await expect(page.getByText('3 of 3 settled')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Everyone.s square/ })).toBeVisible()
  await expect(page.getByText('Total trip spend ₹12,600')).toBeVisible()
})

test('the admin closes and reopens the trip from the trip menu', async ({ page }) => {
  const base = await openDemo(page)
  await page.goto(`${base}/summary`)
  await expect(page.getByText('Trip open — numbers update as expenses are added')).toBeVisible()

  await page.getByRole('button', { name: 'Trip options' }).click()
  await page.getByRole('menuitem', { name: 'Close trip' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Closing locks expenses and shows the final summary to everyone.')
  await dialog.getByRole('button', { name: 'Close trip' }).click()
  await expect(page.getByText('Trip closed', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Trip options' }).click()
  await page.getByRole('menuitem', { name: 'Reopen trip' }).click()
  await expect(page.getByText('Trip open — numbers update as expenses are added')).toBeVisible()
})

test('a slow save does not close the next confirm dialog', async ({ page }) => {
  const base = await openDemo(page)
  // payments reload first, so the first dialog is gone while its save is still finishing
  await page.route('**/rest/v1/expenses*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue()
  })
  await page.goto(`${base}/settle`)
  await markReceived(page, 'Karan', '₹2,900')
  await row(page, 'Riya pays you ₹1,700').getByRole('button', { name: 'Mark received' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Mark ₹1,700 from Riya to Aman as paid?')
  await expect(dialog.getByRole('button', { name: 'Mark as paid' })).toBeEnabled()
  await expect(dialog).toContainText('Mark ₹1,700 from Riya to Aman as paid?')
})
