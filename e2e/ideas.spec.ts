import { expect, test, type Page } from '@playwright/test'
import { openDemo } from './helpers'

/** Opens the demo route with place lookups answered locally. */
async function openRoute(page: Page) {
  await page.route('**/nominatim.openstreetmap.org/**', (route) =>
    route.fulfill({ json: [{ lat: '26.4878', lon: '74.5540' }] }),
  )
  const base = await openDemo(page)
  await page.goto(`${base}/route`)
  await expect(page.getByText('5 stops · 4 legs')).toBeVisible()
}

const card = (page: Page, name: string) =>
  page.locator('div.rounded-lg').filter({ has: page.getByRole('button', { name: `Ideas for ${name}` }) })

test('a place from Ideas becomes the next stop, and can be undone', async ({ page }) => {
  await openRoute(page)
  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Add Brahma Temple to route' }).click()

  await expect(page.getByText('Added Brahma Temple after Pushkar')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Brahma Temple added' })).toBeDisabled()
  await expect(page.getByText('6 stops · 5 legs')).toBeAttached()
  const legs = page.locator('[aria-label^="Travel from "]')
  await expect(legs.nth(3)).toHaveAttribute('aria-label', 'Travel from Pushkar to Brahma Temple: Car/Cab. Change mode')
  // the leg into Udaipur is still by bus
  await expect(legs.nth(4)).toHaveAttribute('aria-label', 'Travel from Brahma Temple to Udaipur: Bus. Change mode')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('5 stops · 4 legs')).toBeAttached()
  await expect(legs).toHaveCount(4)
  await expect(legs.nth(3)).toHaveAttribute('aria-label', 'Travel from Pushkar to Udaipur: Bus. Change mode')
  await expect(sheet.getByRole('button', { name: 'Add Brahma Temple to route' })).toBeEnabled()
})

test('dishes from Ideas are added to the stop notes, also from the stop editor', async ({ page }) => {
  await openRoute(page)
  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Add Malpua to notes' }).click()
  await expect(sheet.getByRole('button', { name: 'Malpua added' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(card(page, 'Pushkar')).toContainText('Try: Malpua')

  // from the editor: the form picks up the new line, and saving it afterwards is not a conflict
  await page.getByRole('button', { name: 'Edit Pushkar' }).click()
  const editor = page.getByRole('dialog')
  await editor.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  await expect(editor.getByRole('button', { name: 'Malpua added' })).toBeDisabled()
  await editor.getByRole('button', { name: 'Add Lassi to notes' }).click()
  await expect(editor.getByRole('textbox', { name: 'Notes' })).toHaveValue(
    'Pushkar lake and Brahma temple\nTry: Malpua\nTry: Lassi',
  )
  await editor.getByRole('button', { name: 'Save stop' }).click()
  await expect(editor).toBeHidden()
  await page.reload()
  await expect(card(page, 'Pushkar')).toContainText('Try: Lassi')
})

test('a closed trip offers nothing to add', async ({ page }) => {
  await openRoute(page)
  const base = new URL(page.url()).pathname.replace(/\/route$/, '')
  await page.goto(base)
  await page.getByRole('button', { name: 'Trip options' }).click()
  await page.getByRole('menuitem', { name: 'Close trip' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close trip' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.goto(`${base}/route`)
  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Brahma Temple')).toBeVisible()
  await expect(sheet.getByRole('button', { name: /^Add / })).toHaveCount(0)
})
