import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { DashboardData, RevenueForecast } from '../../src/api/dashboard'
import type { Vehicle } from '../../src/api/vehicles'

const dashboard: DashboardData = {
  monthStart: '2026-12-01',
  rentDue: 750,
  amountPaid: 600,
  driverRentShortfall: 150,
  companyExpensePaid: 600,
  maintenancePaid: 600,
  companyMaintenancePaid: 600,
  collectionRate: 80,
  outstandingDriverDebt: 650,
  companyOwesDrivers: 0,
  driversWithDebt: 1,
  yellowAlerts: 1,
  redAlerts: 0,
  vehicles: [{
    vehicleId: 901,
    vehicleName: 'Test Renault Logan',
    rentDue: 750,
    amountPaid: 600,
    driverRentShortfall: 150,
    companyExpensePaid: 600,
    maintenancePaid: 600,
    companyMaintenancePaid: 600,
    collectionRate: 80,
  }],
}

const forecast: RevenueForecast = {
  year: 2026,
  month: 12,
  asOfDate: '2026-12-15',
  expectedMonthlyRevenue: 22350,
  actualCollectedRevenue: 600,
  outstandingRent: 150,
  remainingExpectedRevenue: 8400,
  unrecordedExpectedRevenue: 13200,
  pendingDailyRecords: 26,
}

const vehicles: Vehicle[] = [{
  vehicleId: 901,
  brand: 'Test Renault',
  model: 'Logan',
  vehicleYear: 2013,
  licensePlate: 'TEST-901',
  chassisNumber: 'TEST-CHASSIS',
  engineNumber: 'TEST-ENGINE',
  licenseExpiryDate: '2099-12-31',
  ownershipType: 'Company-Owned',
  isArchived: false,
  archivedAt: null,
}]

async function mockApi(page: Page) {
  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname

    switch (path) {
      case '/api/auth/login':
        await route.fulfill({
          json: {
            token: 'mock-test-token',
            tokenType: 'Bearer',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
            role: 'Owner',
          },
        })
        break

      case '/api/dashboard':
        await route.fulfill({ json: dashboard })
        break

      case '/api/dashboard/revenue-forecast':
        await route.fulfill({ json: forecast })
        break

      case '/api/assignments/active':
        await route.fulfill({ json: [] })
        break

      case '/api/vehicles':
        await route.fulfill({ json: vehicles })
        break

      default:
        await route.fulfill({
          status: 404,
          json: { message: 'Unexpected test endpoint' },
        })
    }
  })
}

async function signIn(page: Page) {
  await page.goto('/login')
  await page.locator('input[type="password"]').fill('mock-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByText('Fleet Overview', { exact: true })).toBeVisible()
}

async function openVehicles(page: Page) {
  await page.getByText('Quick Navigation', { exact: true }).waitFor()
  await page.locator('a[href="/vehicles"]').filter({ hasText: 'Vehicles' }).last().click()
  await expect(page).toHaveURL(/\/vehicles$/)
}

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test('AUTH-03: successful owner login', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('Collected Revenue', { exact: true })).toBeVisible()
})

test('AUTH-04: owner logout', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Sign out', exact: true }).last().click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.locator('input[type="password"]')).toBeVisible()
})

test('DASH-01: financial values', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText(/22,350\.00/).first()).toBeVisible()
  await expect(page.getByText(/650\.00/).first()).toBeVisible()
  await expect(page.getByText('80.0%', { exact: true }).first()).toBeVisible()
})

test('DASH-02: forecast achievement', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('2.7%', { exact: true })).toBeVisible()
})

test('DASH-03: monthly filtering', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('Collected Revenue', { exact: true })).toBeVisible()

  const request = page.waitForRequest(req => {
    const url = new URL(req.url())
    return url.pathname === '/api/dashboard' &&
      url.searchParams.get('year') === '2025' &&
      url.searchParams.get('month') === '11'
  })

  await page.getByLabel('Select reporting month').fill('2025-11')
  await request
  await expect(page.getByText('November 2025', { exact: true }).first()).toBeVisible()
})

test('DASH-04: refresh dashboard', async ({ page }) => {
  await signIn(page)
  const button = page.getByRole('button', { name: 'Refresh dashboard' })
  await expect(button).toBeEnabled()

  const request = page.waitForRequest(req =>
    new URL(req.url()).pathname === '/api/dashboard'
  )

  await button.click()
  await request
  await expect(button).toBeEnabled()
})

test('VEH-01: vehicles loading and search', async ({ page }) => {
  await signIn(page)
  await openVehicles(page)

  const search = page.getByRole('textbox', { name: 'Search vehicles' })
  await expect(page.getByText('Test Renault Logan', { exact: true }).filter({ visible: true })).toBeVisible()

  await search.fill('NOT-FOUND')
  await expect(page.getByText('No vehicles found.', { exact: true }).filter({ visible: true })).toBeVisible()

  await search.fill('TEST-901')
  await expect(page.getByText('Test Renault Logan', { exact: true }).filter({ visible: true })).toBeVisible()
})

test('NAV-01: application navigation', async ({ page }) => {
  await signIn(page)
  await openVehicles(page)
  await expect(page.getByRole('heading', { name: 'Vehicles', exact: true }).last()).toBeVisible()
})

test('NAV-02: browser history', async ({ page }) => {
  await signIn(page)
  await openVehicles(page)
  await page.goBack()
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/vehicles$/)
})

test('UI-02: authenticated dashboard fits viewport', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('Vehicle Performance', { exact: true })).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  )).toBeLessThanOrEqual(1)
})

test('API-02: dashboard failure and recovery', async ({ page }) => {
  await page.route('**/api/dashboard?*', route =>
    route.fulfill({ status: 500, json: { message: 'Test failure' } })
  )

  await signIn(page)
  await expect(page.getByRole('alert')).toContainText('Unable to load dashboard data.')

  await page.unroute('**/api/dashboard?*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Collected Revenue', { exact: true })).toBeVisible()
})

test('AUTH-05: unauthorized session is cleared', async ({ page }) => {
  await signIn(page)
  await expect(page.getByText('Collected Revenue', { exact: true })).toBeVisible()

  await page.route('**/api/dashboard?*', route =>
    route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
  )

  await page.getByRole('button', { name: 'Refresh dashboard' }).click()
  await expect(page).toHaveURL(/\/login$/)
})

test('MOBILE-87: bilingual bottom navigation and sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const nav = page.getByTestId('mobile-navigation')
  await signIn(page)
  await expect(nav).toBeVisible()
  await expect(nav.getByRole('link')).toHaveCount(4)
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Vehicles' }).click()
  await expect(page).toHaveURL(/\/vehicles$/)
  await page.locator('header span[lang="ar"]').click()
  await expect(nav).toHaveCSS('direction', 'rtl')
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(nav.getByRole('link', { name: 'السيارات' })).toHaveAttribute('aria-current', 'page')
  expect(await nav.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await nav.getByRole('button', { name: 'المزيد' }).click()
  const drawer = page.getByRole('dialog')
  await expect(drawer).toBeVisible()
  await drawer.locator('a[href="/dashboard"]').first().click()
  await expect(drawer).toBeHidden()
  await expect(page).toHaveURL(/\/dashboard$/)
  await nav.getByRole('link', { name: 'تسجيل يومي' }).click()
  await expect(page).toHaveURL(/\/daily-records$/)
  await nav.getByRole('link', { name: 'المصروفات' }).click()
  await expect(page).toHaveURL(/\/expenses$/)
  await page.setViewportSize({ width: 1024, height: 768 })
  await expect(nav).toHaveCount(0)
})
