/**
 * Records a ~2 minute walkthrough of the LIVE site as a phone-sized video.
 *
 *   node scripts/demo-video.ts            # writes ~/Documents/tripsplit-demo.webm (OUT_DIR to change)
 *   BASE_URL=http://localhost:3300 node scripts/demo-video.ts
 *
 * Each run creates one demo trip (and one anonymous user) on the Supabase project the site uses.
 */
import { chromium, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL ?? 'https://tripsplit-nu-roan.vercel.app'
// the full-size recording is ~9 MB, so it lives outside the repo (docs/demo/ is gitignored)
const OUT_DIR = process.env.OUT_DIR ?? path.join(process.env.HOME ?? '.', 'Documents')
const TMP_DIR = path.join(process.cwd(), 'docs', 'demo', '.recording')

const istDay = (daysAgo: number) => new Date(Date.now() + 330 * 60_000 - daysAgo * 86_400_000).toISOString().slice(0, 10)

/** Banner shown at the bottom of every page, re-created after each navigation. */
const CAPTION_SCRIPT = `
(() => {
  const KEY = 'demo-caption';
  const ensure = () => {
    let el = document.getElementById('demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'demo-caption';
      el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:2147483647;pointer-events:none;' +
        'background:rgba(20,18,46,.92);color:#fff;font:700 15px/1.3 system-ui,sans-serif;text-align:center;' +
        'padding:11px 14px;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,.35);transition:opacity .2s';
      document.documentElement.appendChild(el);
    }
    el.textContent = sessionStorage.getItem(KEY) || '';
    el.style.opacity = el.textContent ? '1' : '0';
  };
  window.__demoCaption = (text) => { sessionStorage.setItem(KEY, text); ensure(); };
  document.addEventListener('DOMContentLoaded', ensure);
  new MutationObserver(() => { if (!document.getElementById('demo-caption')) ensure(); })
    .observe(document.documentElement, { childList: true });
  ensure();
})();
`

async function main() {
  fs.rmSync(TMP_DIR, { recursive: true, force: true })
  fs.mkdirSync(TMP_DIR, { recursive: true })
  const started = Date.now()

  const browser = await chromium.launch({ slowMo: 150 })
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
    recordVideo: { dir: TMP_DIR, size: { width: 780, height: 1688 } },
  })
  await context.addInitScript(CAPTION_SCRIPT)
  const page = await context.newPage()
  page.setDefaultTimeout(20_000)

  const caption = (text: string) =>
    page.evaluate((t) => (window as unknown as { __demoCaption: (s: string) => void }).__demoCaption(t), text)
  // pauses are scaled so the whole walkthrough lasts about two minutes
  const beat = (ms: number) => page.waitForTimeout(ms * 1.6)
  const shot = async (name: string) => {
    if (process.env.SHOTS_DIR) await page.screenshot({ path: path.join(process.env.SHOTS_DIR, `${name}.png`) })
  }
  const scrollBy = async (px: number) => {
    await page.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), px)
    await beat(900)
  }
  const scrollTop = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  const nav = (name: string) => page.getByRole('navigation', { name: 'Trip sections' }).getByRole('link', { name }).click()

  // 1. start page → demo trip
  await page.goto(BASE)
  await caption('Plan together. Split fairly.')
  await beat(3000)
  await page.getByRole('button', { name: /demo trip/i }).click()
  await page.waitForURL(/\/t\/[0-9a-f-]{36}/)
  const tripPath = new URL(page.url()).pathname

  // 2. home: live balances
  await page.getByRole('heading', { name: 'Rajasthan Trip (Demo)' }).waitFor()
  await caption('Live balances — Neha joined on Day 4')
  await beat(3000)
  await shot('2-home')
  await scrollBy(420)
  await beat(2500)
  await scrollTop()
  await beat(800)

  // 3. route, ideas, add to route, undo
  await nav('Route')
  await page.getByText('5 stops · 4 legs').waitFor()
  await caption('Multi-stop route · AI ideas · one-tap add')
  await beat(2000)
  await scrollBy(500)
  await beat(1500)
  await scrollBy(500)
  await beat(1500)
  await page.getByRole('button', { name: 'Ideas for Pushkar' }).click()
  const sheet = page.getByRole('dialog')
  await beat(3000)
  await shot('3-ideas')
  await sheet.getByRole('button', { name: 'Add Brahma Temple to route' }).click()
  await page.getByText('Added Brahma Temple after Pushkar').waitFor()
  await beat(2500)
  await page.getByRole('button', { name: 'Undo' }).click()
  await beat(2000)
  await page.keyboard.press('Escape')
  await beat(800)

  // 4. place search
  await scrollTop()
  await beat(600)
  await caption('Search any place — exact coordinates')
  await page.getByRole('button', { name: 'Insert a stop between Jaipur and Ajmer' }).click()
  const place = page.getByRole('combobox', { name: 'Place' })
  await place.pressSequentially('Mount Abu', { delay: 200 })
  await page.getByRole('option', { name: /^Mount Abu Mount Abu,/ }).first().waitFor()
  await beat(3000)
  await shot('4-search')
  await page.getByRole('option', { name: /^Mount Abu Mount Abu,/ }).first().click()
  await beat(2000)
  await page.keyboard.press('Escape') // cancel: the demo trip stays as it was
  await beat(1000)

  // 5. expense for Day 2: Neha is not charged
  await nav('Expenses')
  await beat(1200)
  await page.getByRole('button', { name: /^Add( expense)?$/ }).first().click()
  await caption('Late joiners aren’t charged for earlier days · exact rounding')
  await page.getByLabel('Amount').pressSequentially('100', { delay: 200 })
  await page.getByLabel('Title').fill('Chai')
  await page.getByLabel(/^Date/).fill(istDay(4)) // Day 2 of the demo trip
  await beat(1500)
  // centre Neha's greyed row so the caption banner does not cover it
  await page.getByText('joined Day 4').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await beat(3500)
  await shot('5-expense')
  await page.getByRole('button', { name: 'Save expense' }).click()
  await page.getByText('Chai').first().waitFor()
  await beat(2500)

  // 6. settle up
  await page.goto(`${BASE}${tripPath}/settle`)
  await page.getByRole('heading', { name: 'Your payments' }).waitFor()
  await caption('Fewest payments to settle')
  await beat(3500)
  await page.getByRole('listitem').filter({ hasText: 'Karan pays you' }).getByRole('button', { name: 'Mark received' }).click()
  await beat(2000)
  await page.getByRole('dialog').getByRole('button', { name: 'Mark as paid' }).click()
  await page.getByText('1 of 3 settled').waitFor()
  await beat(3500)
  await shot('6-settled')

  // 7. summary, then dark mode
  await page.goto(`${BASE}${tripPath}/summary`)
  await page.getByRole('heading', { name: 'By category' }).waitFor()
  await caption('Charts · dark mode · installable')
  await beat(2500)
  await scrollBy(450)
  await beat(2500)
  await scrollTop()
  await beat(800)
  await page.getByRole('button', { name: 'Change theme' }).first().click()
  await page.getByRole('menuitem', { name: 'Dark' }).click()
  await beat(3000)
  await shot('7-dark')
  await caption('TripSplit — tripsplit-nu-roan.vercel.app')
  await beat(2500)

  const video = page.video()
  await context.close() // flushes the recording
  await browser.close()
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const target = path.join(OUT_DIR, 'tripsplit-demo.webm')
  fs.renameSync(await video!.path(), target)
  fs.rmSync(TMP_DIR, { recursive: true, force: true })
  const seconds = Math.round((Date.now() - started) / 1000)
  console.log(`wrote ${target} (${(fs.statSync(target).size / 1e6).toFixed(1)} MB, about ${seconds}s)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
