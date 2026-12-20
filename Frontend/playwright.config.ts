import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30000,
  forbidOnly: true,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    serviceWorkers: 'block',
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },

  projects: [
    {
      name: 'Desktop Firefox',
      use: {
    serviceWorkers: 'block',
        browserName: 'firefox',
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'iPhone 11 WebKit',
      use: {
    serviceWorkers: 'block',
        ...devices['iPhone 11'],
        browserName: 'webkit',
      },
    },
    {
      name: 'Desktop Chromium',
      use: {
    serviceWorkers: 'block',
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'Desktop WebKit',
      use: {
    serviceWorkers: 'block',
        browserName: 'webkit',
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'iPhone WebKit',
      use: {
    serviceWorkers: 'block',
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
      },
    },
    {
      name: 'Tablet Chromium',
      use: {
    serviceWorkers: 'block',
        browserName: 'chromium',
        viewport: { width: 768, height: 1024 },
        hasTouch: true,
      },
    },
  ],
})