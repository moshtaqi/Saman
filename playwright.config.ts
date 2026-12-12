import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 35_000,
  expect: { timeout: 8_000 },
  reporter: 'line',
})
