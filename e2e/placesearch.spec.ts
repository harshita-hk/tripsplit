import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'

// Photon is mocked so the test does not depend on a public service being up.
const DAUSA = { lat: 27.0123, lon: 76.4567 }

test('picking a suggested place saves its coordinates; free text still works', async ({ page }) => {
  const photonRequests: URL[] = []
  await page.route('**/photon.komoot.io/**', async (route) => {
    const url = new URL(route.request().url())
    photonRequests.push(url)
    const q = url.searchParams.get('q')!.toLowerCase()
    const features = q.startsWith('dau')
      ? [
          {
            geometry: { coordinates: [DAUSA.lon, DAUSA.lat] },
            properties: { name: 'Dausa', state: 'Rajasthan', country: 'India', osm_id: 11, osm_type: 'R', osm_key: 'place', osm_value: 'city' },
          },
          {
            geometry: { coordinates: [76.5, 27.1] },
            properties: { name: 'Dausa Fort', city: 'Dausa', state: 'Rajasthan', country: 'India', osm_id: 12, osm_type: 'W', osm_key: 'historic', osm_value: 'fort' },
          },
        ]
      : []
    await route.fulfill({ json: { type: 'FeatureCollection', features } })
  })

  const base = await openDemo(page)
  await page.goto(`${base}/route`)
  await page.getByRole('button', { name: 'Insert a stop between Jaipur and Ajmer' }).click()
  await expect(page.getByRole('heading', { name: 'Add stop' })).toBeVisible()

  // type, see suggestions, pick the first
  const place = page.getByRole('combobox', { name: 'Place' })
  await place.fill('Dau')
  await expect(page.getByRole('option')).toHaveCount(2)
  await expect(page.getByText('Search ©')).toBeVisible()
  // ranked near the previous stop (the demo's Jaipur)
  const last = photonRequests.at(-1)!
  expect(Number(last.searchParams.get('lat'))).toBeCloseTo(26.9124, 2)
  expect(Number(last.searchParams.get('lon'))).toBeCloseTo(75.7873, 2)
  await page.getByRole('option', { name: 'Dausa Dausa, Rajasthan, India', exact: true }).click()
  await expect(place).toHaveValue('Dausa')
  await page.getByRole('button', { name: 'Save stop' }).click()
  await expect(page.getByRole('heading', { name: 'Add stop' })).toBeHidden()

  // the saved stop's Google Maps link uses the picked coordinates, not the name
  const link = page.getByRole('link', { name: 'View Dausa on Google Maps' })
  await expect(link).toBeVisible()
  const href = (await link.getAttribute('href'))!
  expect(decodeURIComponent(new URL(href).searchParams.get('query')!)).toBe(`${DAUSA.lat},${DAUSA.lon}`)

  // free text with no match is still accepted
  await page.getByRole('button', { name: 'Insert a stop between Jaipur and Dausa' }).click()
  await page.getByRole('combobox', { name: 'Place' }).fill('Zzyzx Roadside Dhaba')
  await expect(page.getByText('No matches — you can still use “Zzyzx Roadside Dhaba”')).toBeVisible()
  await page.getByRole('button', { name: 'Save stop' }).click()
  await expect(page.getByRole('heading', { name: 'Add stop' })).toBeHidden()
  await expect(page.getByText('Zzyzx Roadside Dhaba').first()).toBeVisible()

  // editing an existing stop does not pop the suggestions open by itself
  await page.getByRole('button', { name: 'Edit Dausa' }).click()
  await expect(page.getByRole('heading', { name: 'Edit stop' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Place' })).toHaveValue('Dausa')
  await page.waitForTimeout(600)
  await expect(page.getByRole('listbox')).toHaveCount(0)
})
