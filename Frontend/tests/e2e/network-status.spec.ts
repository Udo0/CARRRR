import { test, expect } from '@playwright/test'

test.describe('NETWORK-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  for (const language of ['en', 'ar'] as const) {

    test.beforeEach(async ({ context }) => {
      await context.setOffline(false)
    })

    test(
      'Offline and reconnection - ' + language,
      async ({ page, context }) => {

        await page.addInitScript(lang => {
          localStorage.setItem('carrr.language', lang)
        }, language)

        await page.goto('/login')

        await expect(page.locator('#password')).toBeVisible()

        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          language === 'ar' ? 'rtl' : 'ltr'
        )

        const banner = page.getByTestId('network-status-banner')

        const offlineText = language === 'ar'
          ? 'لا يوجد اتصال بالشبكة. تحقق من اتصالك قبل الحفظ.'
          : 'No network connection. Check your connection before saving.'

        const restoredText = language === 'ar'
          ? 'عاد الاتصال بالشبكة.'
          : 'Network connection restored.'

        await expect(banner).toHaveCount(0)

        try {
          await context.setOffline(true)

          await expect.poll(
            () => page.evaluate(() => navigator.onLine)
          ).toBe(false)

          await expect(banner).toBeVisible()

          await expect(banner).toHaveAttribute(
            'data-status',
            'offline'
          )

          await expect(banner).toHaveAttribute('role', 'alert')

          await expect(banner).toHaveText(offlineText)

          await expect(banner).toHaveCount(1)

          const overflow = await banner.evaluate(
            element => element.scrollWidth > element.clientWidth + 1
          )

          expect(overflow).toBe(false)

          await page.waitForTimeout(3200)

          await expect(banner).toBeVisible()

          await context.setOffline(false)

          await expect.poll(
            () => page.evaluate(() => navigator.onLine)
          ).toBe(true)

          await expect(banner).toHaveAttribute(
            'data-status',
            'restored'
          )

          await expect(banner).toHaveAttribute('role', 'status')

          await expect(banner).toHaveText(restoredText)

          await page.waitForTimeout(1500)

          await expect(banner).toBeVisible()

          await expect(banner).toHaveCount(0, {
            timeout: 3500,
          })

          await expect(page.locator('#password')).toBeVisible()

        } finally {
          await context.setOffline(false)
        }
      }
    )

    test(
      'Repeated network interruptions - ' + language,
      async ({ page, context }) => {

        await page.addInitScript(lang => {
          localStorage.setItem('carrr.language', lang)
        }, language)

        await page.goto('/login')

        await expect(page.locator('#password')).toBeVisible()

        const banner = page.getByTestId('network-status-banner')

        try {
          for (let index = 0; index < 3; index++) {

            await context.setOffline(true)

            await expect(banner).toHaveAttribute(
              'data-status',
              'offline'
            )

            await expect(banner).toHaveCount(1)

            await context.setOffline(false)

            await expect(banner).toHaveAttribute(
              'data-status',
              'restored'
            )

            await expect(banner).toHaveCount(1)
          }

          await context.setOffline(true)

          await expect(banner).toHaveAttribute(
            'data-status',
            'offline'
          )

          await page.waitForTimeout(3200)

          await expect(banner).toBeVisible()

          await expect(banner).toHaveAttribute(
            'data-status',
            'offline'
          )

          await context.setOffline(false)

          await expect(banner).toHaveAttribute(
            'data-status',
            'restored'
          )

          await expect(banner).toHaveCount(0, {
            timeout: 5000,
          })

        } finally {
          await context.setOffline(false)
        }
      }
    )
  }
})
