import { defineConfig } from '@playwright/test'
import os from 'node:os'
import path from 'node:path'

// The end-to-end tests run their own backend (port 8100) and frontend (port 5174),
// with their own database in the temp folder, so they never touch your data
// and don't clash with `npm run dev`.
export const E2E_TODAY = '2026-12-10'
const API_PORT = 8100
const WEB_PORT = 5174
const dbPath = path.join(os.tmpdir(), 'accountable-e2e', 'accountable.db')

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // CI also writes an HTML report (playwright-report/), which the workflow uploads when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    channel: 'chrome',
    baseURL: `http://localhost:${WEB_PORT}`,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ACCOUNTABLE_DB_PATH: dbPath,
        ACCOUNTABLE_TODAY: E2E_TODAY,
        ACCOUNTABLE_TEST_MODE: '1',
        ACCOUNTABLE_RESEED_ON_START: '1',
      },
    },
    {
      // A production build served by `vite preview`, not the dev server: no file
      // watcher or on-demand compiling, which crashed now and then mid-run on Windows.
      // It builds into frontend/dist-e2e and runs alongside your own `npm run dev`.
      command: 'npm run serve:e2e --workspace frontend',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_PORT: String(WEB_PORT),
        VITE_API_PORT: String(API_PORT),
      },
    },
  ],
})
