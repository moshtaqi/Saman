import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await electron.launch({
    args: ['.'],
    cwd: projectRoot,
    env: { ...process.env, SAMAN_E2E: '1' },
  })
  page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
})

test.afterEach(async () => {
  await app.close()
})

test('launches as a sandboxed native app and creates a task', async () => {
  await expect(page.getByRole('heading', { name: 'کارهای امروز' })).toBeVisible()
  const integration = await page.evaluate(async () => ({
    nodeRequire: typeof (window as typeof window & { require?: unknown }).require,
    info: await window.desktop?.app.getInfo(),
  }))
  expect(integration.nodeRequire).toBe('undefined')
  expect(integration.info?.platform).toBe('win32')

  await page.getByRole('button', { name: 'افزودن کار' }).first().click()
  const dialog = page.getByRole('dialog', { name: 'افزودن سریع' })
  await dialog.getByLabel('عبارت افزودن سریع').fill('آزمون دسکتاپ فردا ساعت ۸')
  await dialog.getByRole('button', { name: 'افزودن کار', exact: true }).click()
  await expect(page.getByText('کار اضافه شد')).toBeVisible()
})

test('calendar details sheet traps the narrow layout and closes with Escape', async () => {
  await page.setViewportSize({ width: 600, height: 760 })
  await page.getByRole('link', { name: /تقویم/ }).first().click()
  const cells = page.getByRole('gridcell')
  await cells.nth(10).click()
  await expect(page.getByRole('dialog', { name: 'جزئیات روز' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'جزئیات روز' })).toBeHidden()
})
