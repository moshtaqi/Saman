import { expect, test, type Page } from '@playwright/test'
import { demoData } from '../../scripts/demo-data.mjs'

async function quickAdd(page: Page, text: string) {
  await page.getByRole('button', { name: 'افزودن کار' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'افزودن سریع' })
  await dialog.getByLabel('عبارت افزودن سریع').fill(text)
  await dialog.getByRole('button', { name: 'افزودن کار', exact: true }).click()
  await expect(dialog).toBeHidden()
}

test('a task typed as a sentence is still there after a restart', async ({ page }) => {
  await page.goto('/')
  await quickAdd(page, 'تماس با چاپخانه امروز ساعت ۱۴:۳۰ #کار')
  const today = page.getByRole('region', { name: 'کارهای امروز' })
  await expect(today.getByText('تماس با چاپخانه')).toBeVisible()
  await page.reload()
  await expect(today.getByText('تماس با چاپخانه')).toBeVisible()
})

test('a daily task is on tomorrow\'s plan too, before and after a restart', async ({ page }) => {
  await page.goto('/')
  await quickAdd(page, 'ورزش هر روز ساعت ۷ صبح')
  for (const restart of [false, true]) {
    if (restart) await page.reload()
    await page.goto('/#/planner')
    await page.getByRole('button', { name: 'روز بعد' }).click()
    await expect(page.getByText('ورزش').first()).toBeVisible()
  }
})

test('finishing one day of a repeating task leaves the next day open', async ({ page }) => {
  await page.goto('/')
  await quickAdd(page, 'ورزش هر روز')
  const progress = page.getByRole('button', { name: /وضعیت امروز/ })
  await page.getByRole('region', { name: 'کارهای امروز' }).getByRole('checkbox', { name: /ورزش/ }).click()
  await expect(progress).toContainText('۱ از ۱')
  await page.clock.install({ time: new Date(Date.now() + 86_400_000) })
  await page.reload()
  await expect(progress).toContainText('۰ از ۱')
})

test('the day sheet opens on a narrow window and closes with Escape', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 760 })
  await page.goto('/#/calendar')
  await page.getByRole('gridcell').nth(10).click()
  const sheet = page.getByRole('dialog', { name: 'جزئیات روز' })
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
})

for (const width of [420, 800, 1400]) {
  test(`every page fits a ${width}px window without errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
    }, demoData())
    for (const route of ['', 'calendar', 'planner', 'focus', 'habits', 'stats', 'notes', 'settings']) {
      await page.goto(`/#/${route}`)
      await expect(page.locator('main h1').first()).toBeVisible()
      const overflow = await page.evaluate(() => {
        const main = document.querySelector('main')!
        return main.scrollWidth - main.clientWidth
      })
      expect(overflow, `/${route}`).toBeLessThanOrEqual(0)
    }
    expect(errors).toEqual([])
  })
}
