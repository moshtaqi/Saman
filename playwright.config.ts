import { defineConfig } from '@playwright/test'

/** Runs the built interface in the Edge that ships with Windows, the same engine as WebView2. */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173', channel: 'msedge', locale: 'fa-IR' },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
})
