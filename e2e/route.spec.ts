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

test('the route, each leg and each stop open in Google Maps', async ({ page }) => {
  const base = await openDemo(page)
  await page.goto(`${base}/route`)

  const full = page.getByRole('link', { name: 'Open in Google Maps' })
  await expect(full).toHaveAttribute('href', /maps\/dir\/\?api=1/)
  await expect(full).toHaveAttribute('target', '_blank')
  await expect(full).toHaveAttribute('rel', 'noopener')
  // Delhi, Jaipur, Ajmer, Pushkar, Udaipur: demo stops carry coordinates
  const href = decodeURIComponent((await full.getAttribute('href'))!)
  expect(href).toContain('origin=28.6139,77.209&')
  expect(href).toContain('destination=24.5854,73.7125&')
  expect(href).toMatch(/waypoints=26\.9124,75\.7873\|26\.\d+,74\.\d+\|26\.\d+,74\.\d+&travelmode=driving$/)

  await expect(page.getByRole('link', { name: /^Directions from .* in Google Maps$/ })).toHaveCount(4)
  await expect(page.getByRole('link', { name: 'Directions from Delhi to Jaipur in Google Maps' })).toHaveAttribute(
    'href',
    /travelmode=transit/,
  )
  await expect(page.getByRole('link', { name: 'View Ajmer on Google Maps' })).toHaveAttribute(
    'href',
    /maps\/search\/\?api=1&query=26\./,
  )
})

test('a demo stop shows its saved ideas without asking the AI', async ({ page }) => {
  let asked = 0
  await page.route('**/api/suggest', (route) => {
    asked += 1
    return route.fulfill({ json: { places: ['Fresh place'], food: ['Fresh food'], travelTip: 'Fresh tip.' } })
  })
  const base = await openDemo(page)
  await page.goto(`${base}/route`)

  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Pushkar Lake and ghats')).toBeVisible()
  await expect(sheet.getByText('Brahma Temple')).toBeVisible()
  await expect(sheet.getByText('Malpua')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Places to visit (5)' })).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Local food (4)' })).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Travel tip' })).toBeVisible()
  await expect(sheet.getByRole('link', { name: 'Find Brahma Temple on Google Maps' })).toHaveAttribute(
    'href',
    /maps\/search\/\?api=1&query=Brahma%20Temple%2C%20Pushkar$/,
  )
  await expect(sheet.getByText('AI suggestions · check before you go')).toBeVisible()
  expect(asked).toBe(0)

  // refreshing asks again, and the answer is saved with the stop
  await sheet.getByRole('button', { name: 'Refresh ideas' }).click()
  await expect(sheet.getByText('Fresh place')).toBeVisible()
  expect(asked).toBe(1)
  await page.reload()
  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  await expect(page.getByRole('dialog').getByText('Fresh place')).toBeVisible()
  expect(asked).toBe(1)
})
