/** Screenshots of every page with invented data: node scripts/screens.mjs <out-dir> [width] [height] [page…] */
import { chromium } from '@playwright/test'
import { demoData } from './demo-data.mjs'

const [out = 'docs/screens', width = '1400', height = '900', ...only] = process.argv.slice(2)
const pages = { home: '', calendar: 'calendar', planner: 'planner', focus: 'focus', habits: 'habits', stats: 'stats', notes: 'notes', settings: 'settings' }
// a fixed mid-afternoon, so the pictures do not depend on when they are taken
const now = new Date(2026, 11, 12, 14, 20)

const browser = await chromium.launch({ channel: 'msedge' })
const context = await browser.newContext({ viewport: { width: +width, height: +height }, deviceScaleFactor: 1, locale: 'fa-IR', reducedMotion: 'reduce' })
await context.clock.install({ time: now })
await context.addInitScript((entries) => {
  for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
}, demoData(now))
const page = await context.newPage()
page.on('pageerror', (error) => console.error('page error:', error.message))
page.on('console', (message) => message.type() === 'error' && !/frame-ancestors/.test(message.text()) && console.error('console:', message.text()))
for (const [name, route] of Object.entries(pages)) {
  if (only.length && !only.includes(name)) continue
  await page.goto(`http://localhost:5173/#/${route}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  if (name === 'planner') {
    await page.getByRole('radio', { name: 'هفتگی' }).click()
    await page.waitForTimeout(200)
  }
  await page.screenshot({ path: `${out}/${name}.png` })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (wide > 0) console.log(`${name}: ${wide}px wider than the window`)
}

if (only.length && !only.includes('posters')) process.exit(0)
// the date poster on five days of the year; three of them are festivals
const days = [[2027, 2, 21], [2027, 3, 2], [2027, 9, 8], [2026, 11, 12], [2026, 11, 21]]
for (const [i, [y, m, d]] of days.entries()) {
  const view = await browser.newContext({ viewport: { width: 1400, height: 900 }, locale: 'fa-IR', reducedMotion: 'reduce' })
  await view.clock.install({ time: new Date(y, m, d, 9) })
  const tab = await view.newPage()
  await tab.goto('http://localhost:5173/')
  await tab.evaluate(() => document.fonts.ready)
  await tab.waitForTimeout(400)
  await tab.locator('.dashboard-poster').screenshot({ path: `${out}/poster-${i + 1}.png` })
  await view.close()
}
await browser.close()
