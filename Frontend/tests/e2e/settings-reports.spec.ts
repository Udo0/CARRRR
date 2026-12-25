import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

const vehicleText = 'Synthetic Vehicle 01 - Collections: 600 EGP'
const fleetText = 'Synthetic fleet report'

async function navigate(page: Page, path: string) {
  await page.evaluate(path => {
    window.history.pushState(window.history.state, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test.beforeEach(async ({ page, context }) => {
  await page.addInitScript(() => {
    window.open = url => {
      document.documentElement.dataset.openedUrl = String(url)
      return null
    }

    Object.defineProperty(navigator, 'canShare', {
      configurable: true,
      value: (data: ShareData) =>
        Boolean(data.files?.length),
    })

    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (data: ShareData) => {
        document.documentElement.dataset.sharedCount =
          String(data.files?.length || 0)

        document.documentElement.dataset.sharedType =
          data.files?.[0]?.type || ''

        document.documentElement.dataset.sharedText =
          data.text || ''

        return Promise.resolve()
      },
    })
  })

  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    const path = url.pathname

    if (!path.startsWith('/api/'))
      return route.continue()

    const period = {
      periodType: url.searchParams.get('periodType') || 'weekly',
      periodStart: '2024-01-01',
      periodEnd: '2024-01-15',
      scheduledPeriodEnd: '2024-01-31',
      isPartialPeriod: true,
      calendarDays: 15,
    }

    const attendance = {
      recordedDays: 1,
      workedDays: 1,
      offDays: 0,
      maintenanceDays: 0,
      absentDays: 0,
      notRecordedDays: 0,
    }

    switch (path) {
      case '/api/auth/login':
        return route.fulfill({
          json: {
            token: 'mock-settings-token',
            tokenType: 'Bearer',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
            role: 'Owner',
          },
        })

      case '/api/auth/me':
        return route.fulfill({
          json: {
            username: 'Synthetic Owner',
            role: 'Owner',
            authenticated: true,
          },
        })

      case '/api/dashboard':
        return route.fulfill({
          json: {
            monthStart: '2024-01-01',
            rentDue: 0,
            amountPaid: 0,
            driverRentShortfall: 0,
            companyExpensePaid: 0,
            maintenancePaid: 0,
            companyMaintenancePaid: 0,
            collectionRate: 0,
            outstandingDriverDebt: 0,
            companyOwesDrivers: 0,
            driversWithDebt: 0,
            yellowAlerts: 0,
            redAlerts: 0,
            vehicles: [],
          },
        })

      case '/api/dashboard/revenue-forecast':
        return route.fulfill({
          json: {
            year: 2024,
            month: 1,
            asOfDate: '2024-01-15',
            expectedMonthlyRevenue: 0,
            actualCollectedRevenue: 0,
            outstandingRent: 0,
            remainingExpectedRevenue: 0,
            unrecordedExpectedRevenue: 0,
            pendingDailyRecords: 0,
          },
        })

      case '/api/assignments/active':
        return route.fulfill({ json: [] })

      case '/api/reports/period':
        return route.fulfill({
          json: {
            period,
            attendance,
            cashFlow: {
              rentDue: 1200,
              rentalCollections: 1200,
              driverRentShortfall: 0,
              debtCollections: 0,
              companyRefunds: 0,
              maintenancePaid: 0,
              otherExpensesPaid: 0,
              totalCompanyExpenses: 0,
              totalCashInflows: 1200,
              totalCashOutflows: 0,
              netCashFlow: 1200,
              collectionRate: 100,
            },
            debt: {
              openingDriverReceivables: 0,
              openingCompanyLiabilities: 0,
              closingDriverReceivables: 0,
              closingCompanyLiabilities: 0,
              openingNetBalance: 0,
              closingNetBalance: 0,
              netBalanceMovement: 0,
            },
            vehicles: [1, 2].map(id => ({
              vehicleId: id,
              vehicleName: `Synthetic Vehicle 0${id}`,
              isArchived: false,
              rentDue: 600,
              rentalCollections: 600,
              driverRentShortfall: 0,
              maintenancePaid: 0,
              otherExpensesPaid: 0,
              netVehicleCashFlow: 600,
              attendance,
            })),
          },
        })

      case '/api/reports/share/vehicle/1':
        return route.fulfill({
          json: {
            title: 'Synthetic vehicle report',
            scope: 'vehicle',
            period,
            text: vehicleText,
          },
        })

      case '/api/reports/share/fleet':
        return route.fulfill({
          json: {
            title: 'Synthetic fleet report',
            scope: 'fleet',
            period,
            text: fleetText,
          },
        })

      default:
        return route.fulfill({
          status: 404,
          json: { message: 'Unexpected test endpoint' },
        })
    }
  })

  await page.goto('/')
  await page.locator('input[type="password"]')
    .fill('synthetic-test-password')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await page.waitForURL('**/dashboard')
})

test('settings loads owner profile and saves report preference', async ({ page }) => {
  await navigate(page, '/settings')

  await expect(
    page.getByText('Synthetic Owner', { exact: true })
  ).toBeVisible()

  const monthly = page.getByRole('button', {
    name: 'Monthly',
    exact: true,
  })

  await monthly.click()
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')

  const request = page.waitForRequest(req =>
    new URL(req.url()).pathname === '/api/reports/period'
  )

  await navigate(page, '/reports')

  expect(new URL((await request).url()).searchParams.get('periodType'))
    .toBe('monthly')

  await navigate(page, '/settings')
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')
})

test('vehicle report generates PNG and supports Egyptian WhatsApp numbers', async ({ page }) => {
  await navigate(page, '/reports')

  const prepare = page.getByRole('button', {
    name: 'Prepare report',
    exact: true,
  })

  await expect(prepare).toBeDisabled()

  const vehicle = page.getByLabel('Vehicle', { exact: true })

  await vehicle.selectOption('1')
  await prepare.click()

  const image = page.getByRole('img', {
    name: 'Report image 1',
    exact: true,
  })

  await expect(image).toBeVisible()

  const png = await image.evaluate(async element => {
    const response = await fetch(
      (element as HTMLImageElement).src
    )

    const blob = await response.blob()
    const bytes = new Uint8Array(await blob.arrayBuffer())

    return {
      type: blob.type,
      size: blob.size,
      signature: Array.from(bytes.slice(0, 8)),
    }
  })

  expect(png.type).toBe('image/png')
  expect(png.size).toBeGreaterThan(1000)

  expect(png.signature).toEqual(
    [137, 80, 78, 71, 13, 10, 26, 10]
  )

  await expect(
    page.getByRole('link', {
      name: 'Download image 1',
      exact: true,
    })
  ).toHaveAttribute('download', 'carrr-report-1.png')

  await page.getByRole('button', {
    name: 'Share image',
    exact: true,
  }).click()

  await expect(page.locator('html'))
    .toHaveAttribute('data-shared-count', '1')

  await expect(page.locator('html'))
    .toHaveAttribute('data-shared-type', 'image/png')

  await expect(page.locator('html'))
    .toHaveAttribute('data-shared-text', '')

  const phone = page.getByLabel('WhatsApp number', {
    exact: true,
  })

  const open = page.getByRole('button', {
    name: 'Open WhatsApp chat',
    exact: true,
  })

  await phone.fill('123')
  await expect(open).toBeDisabled()

  await phone.fill('01000000000')
  await expect(open).toBeEnabled()
  await open.click()

  await expect(page.locator('html'))
    .toHaveAttribute(
      'data-opened-url',
      'https://wa.me/201000000000'
    )

  await phone.fill('+1 (202) 555-0123')
  await open.click()

  await expect(page.locator('html'))
    .toHaveAttribute(
      'data-opened-url',
      'https://wa.me/12025550123'
    )

  await vehicle.selectOption('2')

  await expect(image).toHaveCount(0)
  await expect(open).toHaveCount(0)
})

test('changing period or date invalidates report preview', async ({ page }) => {
  await navigate(page, '/reports')

  const prepare = page.getByRole('button', {
    name: 'Prepare report',
    exact: true,
  })

  const preview = page.getByLabel('Report preview', { exact: true })

  await page.getByRole('button', { name: 'Fleet report', exact: true }).click()
  await prepare.click()
  await expect(preview).toHaveValue(fleetText)

  const dateRequest = page.waitForRequest(req => {
    const url = new URL(req.url())
    return url.pathname === '/api/reports/period'
      && url.searchParams.get('referenceDate') === '2024-01-15'
  })

  await page.getByLabel('Report reference date', { exact: true })
    .fill('2024-01-15')

  await dateRequest
  await expect(preview).toHaveCount(0)

  await page.getByRole('button', { name: 'Fleet report', exact: true }).click()
  await prepare.click()
  await expect(preview).toHaveValue(fleetText)

  await page.getByRole('button', { name: 'Monthly', exact: true }).click()
  await expect(preview).toHaveCount(0)

  await page.getByRole('button', { name: 'Fleet report', exact: true }).click()

  const shareRequest = page.waitForRequest(req =>
    new URL(req.url()).pathname === '/api/reports/share/fleet'
  )

  await prepare.click()

  const params = new URL((await shareRequest).url()).searchParams
  expect(params.get('periodType')).toBe('monthly')
  expect(params.get('referenceDate')).toBe('2024-01-15')

  await expect(preview).toHaveValue(fleetText)
})

test('settings recovers from profile error and switches language', async ({ page }) => {
  let failProfile = true

  await page.route(
    url => url.pathname === '/api/auth/me',
    route => failProfile
      ? route.fulfill({
          status: 500,
          json: { message: 'Synthetic profile failure' },
        })
      : route.fallback()
  )

  await navigate(page, '/settings')

  await expect(
    page.getByText('Unable to load account.', { exact: true })
  ).toBeVisible()

  failProfile = false

  await page.getByRole('button', {
    name: 'Retry',
    exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Owner', { exact: true })
  ).toBeVisible()

  await page.getByRole('button', {
    name: 'Switch to Arabic',
    exact: true,
  }).last().click()

  await expect(page.locator('html'))
    .toHaveAttribute('dir', 'rtl')

  await expect(page.locator('section').getByText(
    '\u0627\u0644\u0639\u0631\u0628\u064a\u0629',
    { exact: true }
  )).toBeVisible()
})

test('report preparation failure allows safe retry', async ({ page }) => {
  let failReport = true

  await page.route(
    url => url.pathname === '/api/reports/share/vehicle/1',
    route => failReport
      ? route.fulfill({
          status: 500,
          json: { message: 'Synthetic report failure' },
        })
      : route.fallback()
  )

  await navigate(page, '/reports')

  await page.getByLabel('Vehicle', {
    exact: true,
  }).selectOption('1')

  const prepare = page.getByRole('button', {
    name: 'Prepare report',
    exact: true,
  })

  await prepare.click()

  await expect(
    page.getByText('Unable to prepare report.', { exact: true })
  ).toBeVisible()

  await expect(
    page.getByLabel('Report preview', { exact: true })
  ).toHaveCount(0)

  failReport = false

  await prepare.click()

  await expect(
    page.getByLabel('Report preview', { exact: true })
  ).toHaveValue(vehicleText)
})
