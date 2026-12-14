import { defineConfig, devices } from '@playwright/test'

const url = process.env.TEST_URL
const touch = { testIgnore: '**/tests/desktop.spec.ts' }
export default defineConfig({
  testMatch: '**/tests/*.spec.ts',
  workers: 1,
  timeout: 120000,
  expect: { timeout: 10000 },
  use: { baseURL: url || 'http://127.0.0.1:4173', screenshot: 'only-on-failure' },
  webServer: url ? undefined : {
    env: { NOD_TEST_FIXTURES: '1' },
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'android', ...touch, use: { ...devices['Pixel 7'] } },
    { name: 'ios', ...touch, use: { ...devices['iPhone 13'] } },
    { name: 'tablet', ...touch, use: { ...devices['iPad Pro 11'] } },
  ],
})
