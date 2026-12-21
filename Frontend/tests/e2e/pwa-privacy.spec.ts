import { test, expect } from '@playwright/test'

test.use({ serviceWorkers: 'allow' })

test('PWA-PRIVACY-87: offline fallback and cache isolation',
  async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium',
      'Service worker lifecycle test uses Chromium')

    await page.goto('/login')

    await expect.poll(() =>
      page.evaluate(() =>
        navigator.serviceWorker.controller !== null
      ), { timeout: 15000 }
    ).toBe(true)

    const methods: string[] = []

    await page.route('**/api/pwa-privacy-probe', route => {
      methods.push(route.request().method())

      return route.fulfill({
        json: { value: 'Synthetic private record' },
        headers: { 'Cache-Control': 'no-store' },
      })
    })

    await page.evaluate(async () => {
      await fetch('/api/pwa-privacy-probe')
      await fetch('/api/pwa-privacy-probe', {
        method: 'POST',
        body: JSON.stringify({ amount: 1500 }),
        headers: { 'Content-Type': 'application/json' },
      })
    })

    expect(methods).toEqual(['GET', 'POST'])

    const entries = await page.evaluate(async () => {
      const names = (await caches.keys())
        .filter(name => name.startsWith('carrr-offline-'))

      const paths: string[] = []

      for (const name of names) {
        const cache = await caches.open(name)

        for (const request of await cache.keys()) {
          paths.push(new URL(request.url).pathname)
        }
      }

      return paths
    })

    expect(entries).toEqual(['/offline.html'])

    await page.unroute('**/api/pwa-privacy-probe')

    try {
      await context.setOffline(true)
      await page.goto('/login?offline-test=1')

      await expect(
        page.locator('[data-carrr-offline]')
      ).toBeVisible()

      await expect(
        page.getByText("You're offline")
      ).toBeVisible()
    } finally {
      await context.setOffline(false)
    }

    await page.goto('/login')
    await expect(page.locator('#password')).toBeVisible()
  }
)
