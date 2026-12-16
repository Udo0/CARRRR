import { test, expect } from '@playwright/test'
import type { Driver, DriverDailyRecord } from '../../src/api/drivers'

const activeDriver: Driver = {
  driverId: 9901,
  fullName: 'Synthetic Driver One',
  mobileNumber: '00000000001',
  nationalId: null,
  address: 'Synthetic Address',
  emergencyContact: '00000000002',
  licenseNumber: 'DEMO-LICENSE-01',
  licenseExpiryDate: '2099-12-31',
  isArchived: false,
  archivedAt: null,
}

const archivedDriver: Driver = {
  ...activeDriver,
  driverId: 9902,
  fullName: 'Synthetic Driver Two',
  licenseNumber: 'DEMO-LICENSE-02',
  licenseExpiryDate: '2020-01-01',
  isArchived: true,
  archivedAt: '2025-01-01',
}

const dailyRecords: DriverDailyRecord[] = [
  {
    dailyRecordId: 1,
    vehicleId: 9901,
    agreementId: 1,
    driverId: 9901,
    vehicleName: 'Synthetic Vehicle',
    driverName: activeDriver.fullName,
    recordDate: '2026-12-11',
    dayStatus: 'Working Day',
    agreementRate: 600,
    rentDue: 600,
    amountPaid: 400,
    rentResponsibility: 'Driver',
    rentShortfall: 200,
    notes: null,
    createdAt: '2026-12-11T12:00:00',
  },
  {
    dailyRecordId: 2,
    vehicleId: 9901,
    agreementId: 1,
    driverId: 9901,
    vehicleName: 'Synthetic Vehicle',
    driverName: activeDriver.fullName,
    recordDate: '2026-12-12',
    dayStatus: 'Absent',
    agreementRate: 600,
    rentDue: 600,
    amountPaid: 0,
    rentResponsibility: 'Driver',
    rentShortfall: 600,
    notes: null,
    createdAt: '2026-12-12T12:00:00',
  },
]

test.beforeEach(async ({ page, context, baseURL }) => {
  let drivers = [
    { ...activeDriver },
    { ...archivedDriver },
  ]

  const origin = new URL(
    baseURL ?? 'http://localhost:5174'
  ).origin

  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    const method = route.request().method()
    const path = url.pathname

    if (path.startsWith('/api/')) {
      if (path === '/api/auth/login' && method === 'POST') {
        return route.fulfill({
          json: {
            token: 'synthetic-drivers-token',
            tokenType: 'Bearer',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
            role: 'Owner',
          },
        })
      }

      if (path === '/api/dashboard') {
        return route.fulfill({
          json: {
            monthStart: '2026-12-01',
            rentDue: 1200,
            amountPaid: 400,
            driverRentShortfall: 800,
            companyExpensePaid: 0,
            maintenancePaid: 0,
            companyMaintenancePaid: 0,
            collectionRate: 33.33,
            outstandingDriverDebt: 800,
            companyOwesDrivers: 0,
            driversWithDebt: 1,
            yellowAlerts: 1,
            redAlerts: 0,
            vehicles: [],
          },
        })
      }

      if (path === '/api/dashboard/revenue-forecast') {
        return route.fulfill({
          json: {
            year: 2026,
            month: 12,
            asOfDate: '2026-12-15',
            expectedMonthlyRevenue: 18000,
            actualCollectedRevenue: 400,
            outstandingRent: 800,
            remainingExpectedRevenue: 9000,
            unrecordedExpectedRevenue: 7800,
            pendingDailyRecords: 13,
            vehicles: [],
          },
        })
      }

      if (path === '/api/drivers' && method === 'GET') {
        return route.fulfill({ json: drivers })
      }

      if (path === '/api/drivers' && method === 'POST') {
        const driver = {
          ...activeDriver,
          ...route.request().postDataJSON(),
          driverId: 9903,
          isArchived: false,
          archivedAt: null,
        }

        drivers.push(driver)
        return route.fulfill({ status: 201, json: driver })
      }

      if (path === '/api/assignments/active') {
        return route.fulfill({ json: [] })
      }

      if (path === '/api/debts') {
        return route.fulfill({
          json: [
            {
              driverId: 9901,
              fullName: activeDriver.fullName,
              balance: 800,
              status: 'DriverOwesCompany',
              alertLevel: 'Yellow',
            },
            {
              driverId: 9902,
              fullName: archivedDriver.fullName,
              balance: 1200,
              status: 'DriverOwesCompany',
              alertLevel: 'Red',
            },
          ],
        })
      }

      const historyMatch = path.match(/^\/api\/history\/driver\/(\d+)$/)

      if (historyMatch) {
        const driver = drivers.find(
          d => d.driverId === Number(historyMatch[1])
        )

        if (!driver) return route.fulfill({ status: 404 })

        return route.fulfill({
          json: {
            driver,
            assignments: [],
            agreements: [],
            dailyRecords: driver.driverId === 9901
              ? dailyRecords : [],
            debtBalance: null,
            debtTransactions: [],
          },
        })
      }

      const match = path.match(
        /^\/api\/drivers\/(\d+)(?:\/(archive|restore))?$/
      )

      if (match) {
        const driver = drivers.find(
          d => d.driverId === Number(match[1])
        )

        if (!driver) return route.fulfill({ status: 404 })

        if (method === 'PUT' && !match[2]) {
          Object.assign(driver, route.request().postDataJSON())
          return route.fulfill({ json: driver })
        }

        if (method === 'PATCH' && match[2]) {
          driver.isArchived = match[2] === 'archive'
          driver.archivedAt = driver.isArchived
            ? new Date().toISOString()
            : null

          return route.fulfill({ status: 204 })
        }
      }

      return route.fulfill({
        status: 404,
        json: { message: 'Unmocked API blocked' },
      })
    }

    if (url.origin === origin && method === 'GET') {
      return route.continue()
    }

    return route.abort()
  })

  await page.goto('/login')

  await page.locator('input[type="password"]')
    .fill('mock-password')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await expect(page).toHaveURL(/\/dashboard$/)

  await page.getByText('Quick Navigation', {
    exact: true,
  }).waitFor()

  await page.locator('a[href="/drivers"]')
    .filter({ hasText: 'Drivers' })
    .last()
    .click()

  await expect(page).toHaveURL(/\/drivers$/)

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-01: statistics', async ({ page }) => {
  await expect(page.getByText('Active Drivers', {
    exact: true,
  })).toBeVisible()

  await expect(page.getByText('Outstanding Debts', {
    exact: true,
  })).toBeVisible()
})

test('DRV-02: driver search', async ({ page }) => {
  const search = page.getByLabel('Search drivers')
  await search.fill('nonexistent')

  await expect(page.getByText('No drivers found.')).toBeVisible()

  await search.clear()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-03: archived filter', async ({ page }) => {
  await page.getByRole('tab', { name: 'Archived' }).click()

  await expect(
    page.getByText('Synthetic Driver Two', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-04: available filter', async ({ page }) => {
  await page.getByRole('tab', { name: 'Available' }).click()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-05: add driver', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Driver' }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Full Name').fill('Synthetic New Driver')
  await dialog.getByLabel('Mobile Number').fill('00000000003')
  await dialog.getByLabel('License Number').fill('DEMO-LICENSE-03')

  await dialog.getByRole('button', { name: 'Save Driver' }).click()

  await expect(
    page.getByText('Synthetic New Driver', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-06: edit and preserve personal information', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByLabel('Address'))
    .toHaveValue('Synthetic Address')

  await expect(dialog.getByLabel('Emergency Contact'))
    .toHaveValue('00000000002')

  await dialog.getByLabel('Full Name').fill('Synthetic Updated Driver')

  await dialog.getByRole('button', { name: 'Save Driver' }).click()

  await expect(
    page.getByText('Synthetic Updated Driver', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-07: driver details', async ({ page }) => {
  await page.getByRole('button', { name: 'Details', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByText('Synthetic Address', {
    exact: true,
  })).toBeVisible()

  await expect(dialog.getByText('Driver History', {
    exact: true,
  })).toBeVisible()
})

test('DRV-08: monthly attendance', async ({ page }) => {
  await page.getByRole('button', { name: 'Details', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Month', { exact: true }).fill('2026-12')

  const card = dialog.locator('[data-slot="card"]').filter({
    hasText: 'Absent Days',
  })

  await expect(card).toContainText('1')

  await expect(
    dialog.getByText('Monthly Shortfall', { exact: true })
  ).toBeVisible()
})

test('DRV-09: archive driver', async ({ page }) => {
  await page.getByRole('button', { name: 'Archive', exact: true }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm' }).click()

  await expect(page.getByText('No drivers found.')).toBeVisible()

  await page.getByRole('tab', { name: 'Archived' }).click()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-10: restore driver', async ({ page }) => {
  await page.getByRole('tab', { name: 'Archived' }).click()

  await page.getByRole('button', { name: 'Restore', exact: true }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm' }).click()

  await page.getByRole('tab', { name: 'All', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver Two', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-11: license warnings', async ({ page }) => {
  await expect(
    page.getByText('License Valid', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await page.getByRole('tab', { name: 'Archived' }).click()

  await expect(
    page.getByText('License Expired', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-12: responsive viewport', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  )).toBeLessThanOrEqual(1)
})

test('DRV-13: financial statistics accuracy', async ({ page }) => {
  await page.getByRole('button', {
    name: 'Details', exact: true,
  }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Month', {
    exact: true,
  }).fill('2026-12')

  const money = (value: number) =>
    new Intl.NumberFormat('en-EG', {
      style: 'currency',
      currency: 'EGP',
      maximumFractionDigits: 2,
    }).format(value)

  for (const [label, value] of [
    ['Recorded Rent Due', 1200],
    ['Actual Payments', 400],
    ['Monthly Shortfall', 800],
  ] as const) {
    const card = dialog.locator('[data-slot="card"]').filter({
      hasText: label,
    })

    await expect(card).toContainText(money(value))
  }
})

test('DRV-14: API failure and recovery', async ({ page }) => {
  const pattern = '**/api/drivers'

  await page.route(pattern, route =>
    route.fulfill({
      status: 500,
      json: { message: 'Synthetic API failure' },
    })
  )

  await page.getByRole('button', {
    name: 'Refresh', exact: true,
  }).click()

  await expect(page.getByRole('alert')).toBeVisible()

  await page.unroute(pattern)

  await page.getByRole('button', {
    name: 'Refresh', exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('DRV-15: duplicate license error', async ({ page }) => {
  await page.route('**/api/drivers/9901', route =>
    route.fulfill({
      status: 409,
      json: { message: 'Duplicate license number' },
    })
  )

  await page.getByRole('button', {
    name: 'Edit', exact: true,
  }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('License Number')
    .fill('DEMO-LICENSE-02')

  await dialog.getByRole('button', {
    name: 'Save Driver',
  }).click()

  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(dialog).toBeVisible()
})

test('DRV-16: archive conflict preserves driver', async ({ page }) => {
  await page.route('**/api/drivers/9901/archive', route =>
    route.fulfill({
      status: 409,
      json: { message: 'Active assignment prevents archiving' },
    })
  )

  await page.getByRole('button', {
    name: 'Archive', exact: true,
  }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Confirm' }).click()

  await expect(page.getByRole('alert')).toBeVisible()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('DRV-17: cancel archive', async ({ page }) => {
  let archiveRequests = 0

  page.on('request', request => {
    if (
      request.method() === 'PATCH' &&
      request.url().endsWith('/archive')
    ) {
      archiveRequests++
    }
  })

  await page.getByRole('button', {
    name: 'Archive', exact: true,
  }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Cancel' }).click()

  await expect(page.getByRole('alertdialog')).not.toBeVisible()

  await expect(
    page.getByText('Synthetic Driver One', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  expect(archiveRequests).toBe(0)
})

test('DRV-18: month without daily records', async ({ page }) => {
  await page.getByRole('button', {
    name: 'Details', exact: true,
  }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Month', {
    exact: true,
  }).fill('2025-01')

  await expect(dialog.getByText(
    'No daily records for this month.',
    { exact: true },
  )).toBeVisible()

  const working = dialog.locator('[data-slot="card"]').filter({
    hasText: 'Working Days',
  })

  await expect(working.locator('p')).toHaveText('0')
})
