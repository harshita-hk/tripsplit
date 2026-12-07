import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

test('insert a stop and change a leg mode; both persist after reload', async ({ page }) => {
  const base = await openDemo(page)
  await page.goto(`${base}/route`)

  // insert between Jaipur and Ajmer
  await page.getByRole('button', { name: 'Insert a stop between Jaipur and Ajmer' }).click()
  await expect(page.getByRole('heading', { name: 'Add stop' })).toBeVisible()
  await page.getByLabel('Place').fill('Dausa')
  await page.getByRole('radio', { name: 'Bus' }).click()
  await page.getByRole('button', { name: 'Save stop' }).click()
  await expect(page.getByRole('heading', { name: 'Add stop' })).toBeHidden()

  // change the Ajmer → Pushkar leg to Walking
  await page.getByRole('button', { name: 'Travel from Ajmer to Pushkar: Car/Cab. Change mode' }).click()
  await page.getByRole('radio', { name: 'Walking' }).click()
  await expect(page.getByRole('button', { name: 'Travel from Ajmer to Pushkar: Walking. Change mode' })).toBeVisible()

  const expected = [
    'Travel from Delhi to Jaipur: Train. Change mode',
    'Travel from Jaipur to Dausa: Bus. Change mode',
    'Travel from Dausa to Ajmer: Car/Cab. Change mode',
    'Travel from Ajmer to Pushkar: Walking. Change mode',
    'Travel from Pushkar to Udaipur: Bus. Change mode',
  ]
  const legs = page.getByRole('button', { name: /^Travel from .* to .*: .*\. Change mode$/ })
  await expect(legs).toHaveCount(5)
  expect(await legs.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(expected)

  await page.reload()
  await expect(legs).toHaveCount(5)
  expect(await legs.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual(expected)
})
