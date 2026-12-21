import type {
  DashboardData,
  RevenueForecast,
} from '../../src/api/dashboard'

import { test, expect } from '@playwright/test'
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

const activeVehicle: Vehicle = {
  vehicleId: 9901,
  brand: 'Synthetic Renault',
  model: 'Logan',
  vehicleYear: 2020,
  licensePlate: 'DEMO-9901',
  chassisNumber: 'DEMO-CHASSIS-9901',
  engineNumber: 'DEMO-ENGINE-9901',
  licenseExpiryDate: '2099-12-31',
  ownershipType: 'Company-Owned',
  isArchived: false,
  archivedAt: null,
}

const archivedVehicle: Vehicle = {
  ...activeVehicle,
  vehicleId: 9902,
  brand: 'Synthetic Nissan',
  model: 'Sunny',
  licensePlate: 'DEMO-9902',
  chassisNumber: 'DEMO-CHASSIS-9902',
  engineNumber: 'DEMO-ENGINE-9902',
  isArchived: true,
  archivedAt: '2025-01-01',
}

test.beforeEach(async ({ page, context }) => {
  let vehicles = [
    { ...activeVehicle },
    { ...archivedVehicle },
  ]

  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    const method = route.request().method()
    const path = url.pathname

    if (path.startsWith('/api/')) {
      if (path === '/api/auth/login' && method === 'POST') {
        return route.fulfill({
          json: {
            token: 'mock-vehicles-token',
            tokenType: 'Bearer',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
            role: 'Owner',
          },
        })
      }

      if (path === '/api/dashboard' && method === 'GET') {
        return route.fulfill({ json: dashboard })
      }

      if (
        path === '/api/dashboard/revenue-forecast' &&
        method === 'GET'
      ) {
        return route.fulfill({ json: forecast })
      }

      if (path === '/api/assignments/active' && method === 'GET') {
        return route.fulfill({ json: [] })
      }

      if (path === '/api/vehicles' && method === 'GET') {
        return route.fulfill({ json: vehicles })
      }

      if (path === '/api/vehicles' && method === 'POST') {
        const vehicle = {
          ...activeVehicle,
          ...route.request().postDataJSON(),
          vehicleId: 9903,
        }

        vehicles.push(vehicle)

        return route.fulfill({
          status: 201,
          json: vehicle,
        })
      }

      const match = path.match(
        /^\/api\/vehicles\/(\d+)(?:\/(archive|restore))?$/
      )

      if (match) {
        const id = Number(match[1])
        const action = match[2]
        const vehicle = vehicles.find(v => v.vehicleId === id)

        if (!vehicle) {
          return route.fulfill({
            status: 404,
            json: { message: 'Synthetic vehicle not found' },
          })
        }

        if (method === 'PUT' && !action) {
          Object.assign(vehicle, route.request().postDataJSON())
          return route.fulfill({ json: vehicle })
        }

        if (method === 'PATCH' && action) {
          vehicle.isArchived = action === 'archive'
          vehicle.archivedAt = vehicle.isArchived
            ? new Date().toISOString()
            : null

          return route.fulfill({ status: 204 })
        }

        if (method === 'DELETE' && !action) {
          vehicles = vehicles.filter(v => v.vehicleId !== id)
          return route.fulfill({ status: 204 })
        }
      }

      if (
        path === '/api/history/vehicle/9901' &&
        method === 'GET'
      ) {
        return route.fulfill({
          json: {
            vehicle: activeVehicle,
            assignments: [],
            agreements: [],
            dailyRecords: [],
            expenses: [],
          },
        })
      }

      return route.fulfill({
        status: 404,
        json: { message: 'Unmocked test endpoint blocked' },
      })
    }

    if (url.origin === new URL(process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:5173').origin && method === 'GET') {
      return route.continue()
    }

    return route.abort()
  })

  await page.goto('/login')

  await page.locator('input[type="password"]').fill('mock-password')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await expect(page).toHaveURL(/\/dashboard$/)

  await page.getByText('Quick Navigation', {
    exact: true,
  }).waitFor()

  await page.locator('a[href="/vehicles"]')
    .filter({ hasText: 'Vehicles' })
    .last()
    .click()

  await expect(page).toHaveURL(/\/vehicles$/)

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-02: statistics and initial fleet', async ({ page }) => {
  await expect(page.getByText('Available Vehicles', {
    exact: true,
  })).toBeVisible()

  await expect(page.getByText('Company-Owned', {
    exact: true,
  }).first()).toBeVisible()

  await expect(page.getByText('License Alerts', {
    exact: true,
  })).toBeVisible()

  await expect(
    page.getByRole('tab', { name: 'Available (1)', exact: true })
  ).toBeVisible()
})

test('VEH-03: archived tab', async ({ page }) => {
  await page.getByRole('tab', { name: 'Archived (1)' }).click()

  await expect(
    page.getByText('Synthetic Nissan Sunny', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-04: details dialog', async ({ page }) => {
  await page.getByRole('button', { name: 'Details', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Vehicle Details' })

  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('DEMO-9901', { exact: true })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
})

test('VEH-05: history dialog', async ({ page }) => {
  await page.getByRole('button', { name: 'History', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Vehicle History' })

  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Assignments (0)')).toBeVisible()
  await expect(dialog.getByText('Daily Records (0)')).toBeVisible()
})

test('VEH-06: add vehicle', async ({ page }) => {
  await page.getByRole('button', { name: 'Add Vehicle' }).click()

  const dialog = page.getByRole('dialog', { name: 'Add New Vehicle' })

  await dialog.getByLabel('Brand', { exact: true }).fill('Synthetic Toyota')
  await dialog.getByLabel('Model', { exact: true }).fill('Corolla')
  await dialog.getByLabel('License Plate').fill('DEMO-9903')
  await dialog.getByLabel('Chassis Number').fill('DEMO-CHASSIS-9903')
  await dialog.getByLabel('Engine Number').fill('DEMO-ENGINE-9903')
  await dialog.getByLabel('Model Year').fill('2022')
  await dialog.getByLabel('License Expiry Date').fill('2099-12-31')

  await dialog.getByRole('button', { name: 'Save Vehicle' }).click()

  await expect(page.getByText('Vehicle added successfully.')).toBeVisible()

  await expect(
    page.getByText('Synthetic Toyota Corolla', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-07: edit vehicle', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Edit Vehicle' })

  await dialog.getByLabel('Model', { exact: true }).fill('Logan Updated')
  await dialog.getByRole('button', { name: 'Save Vehicle' }).click()

  await expect(page.getByText('Vehicle updated successfully.')).toBeVisible()

  await expect(
    page.getByText('Synthetic Renault Logan Updated', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-08: archive vehicle', async ({ page }) => {
  await page.getByRole('button', { name: 'Archive', exact: true }).click()

  const dialog = page.getByRole('alertdialog')

  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Archive Vehicle' }).click()

  await expect(page.getByText('Vehicle archived successfully.')).toBeVisible()

  await expect(
    page.getByRole('tab', { name: 'Available (0)', exact: true })
  ).toBeVisible()
})

test('VEH-09: restore vehicle', async ({ page }) => {
  await page.getByRole('tab', { name: 'Archived (1)' }).click()

  await page.getByRole('button', { name: 'Restore', exact: true }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Restore Vehicle' }).click()

  await expect(page.getByText('Vehicle restored successfully.')).toBeVisible()

  await expect(
    page.getByRole('tab', { name: 'Available (2)', exact: true })
  ).toBeVisible()
})

test('VEH-10: cancel delete', async ({ page }) => {
  let deleteRequests = 0

  page.on('request', request => {
    if (request.method() === 'DELETE') deleteRequests++
  })

  await page.getByRole('button', { name: 'Delete', exact: true }).click()

  const dialog = page.getByRole('alertdialog')

  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()

  await expect(dialog).not.toBeVisible()

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  expect(deleteRequests).toBe(0)
})

test('VEH-11: confirm delete', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete', exact: true }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Delete Vehicle' }).click()

  await expect(page.getByText('Vehicle deleted successfully.')).toBeVisible()

  await expect(
    page.getByRole('tab', { name: 'Available (0)', exact: true })
  ).toBeVisible()
})

test('VEH-12: viewport overflow', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  )).toBeLessThanOrEqual(1)
})

test('VEH-13: numerical statistics accuracy', async ({ page }) => {
  const active = page.locator('[data-slot="card"]').filter({
    hasText: 'Available Vehicles',
  })

  const owned = page.locator('[data-slot="card"]').filter({
    hasText: 'Company-Owned',
  })

  const alerts = page.locator('[data-slot="card"]').filter({
    hasText: 'License Alerts',
  })

  await expect(active.locator('.tabular-nums')).toHaveText('1')
  await expect(owned.locator('.tabular-nums')).toHaveText('1')
  await expect(alerts.locator('.tabular-nums')).toHaveText('0')
})

test('VEH-14: vehicles API failure and recovery', async ({ page }) => {
  const pattern = '**/api/vehicles'

  await page.route(pattern, route =>
    route.fulfill({
      status: 500,
      json: { message: 'Synthetic API failure' },
    })
  )

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(
    page.getByRole('alert').filter({ hasText: 'Unable to load vehicles or active assignments.' })
  ).toBeVisible()

  await page.unroute(pattern)

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-15: duplicate vehicle identifiers', async ({ page }) => {
  await page.route('**/api/vehicles/9901', route =>
    route.fulfill({
      status: 409,
      json: { message: 'Synthetic duplicate identifier' },
    })
  )

  await page.getByRole('button', {
    name: 'Edit',
    exact: true,
  }).click()

  const dialog = page.getByRole('dialog', {
    name: 'Edit Vehicle',
  })

  await dialog.getByLabel('License Plate').fill('DEMO-9902')

  await dialog.getByRole('button', {
    name: 'Save Vehicle',
  }).click()

  await expect(dialog.getByRole('alert')).toContainText(
    'A vehicle with these identifiers already exists.'
  )

  await expect(dialog).toBeVisible()
})

test('VEH-16: delete request failure preserves vehicle', async ({ page }) => {
  await page.route('**/api/vehicles/9901', route =>
    route.fulfill({
      status: 409,
      json: { message: 'Synthetic vehicle has dependent records' },
    })
  )

  await page.getByRole('button', {
    name: 'Delete',
    exact: true,
  }).click()

  await page.getByRole('alertdialog')
    .getByRole('button', { name: 'Delete Vehicle' })
    .click()

  await expect(page.getByRole('alert')).toContainText(
    'Synthetic vehicle has dependent records'
  )

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await expect(
    page.getByRole('tab', { name: 'Available (1)', exact: true })
  ).toBeVisible()
})

test('VEH-17: assigned vehicle becomes active', async ({ page }) => {
  await page.route('**/api/assignments/active', route =>
    route.fulfill({
      json: [{
        assignmentId: 9901,
        vehicleId: 9901,
        driverId: 9901,
        driverName: 'Synthetic Driver',
        vehicleName: 'Synthetic Renault Logan',
        startDateTime: '2025-01-01T00:00:00',
        endDateTime: null,
      }],
    })
  )

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(page.getByRole('tab', {
    name: 'Active (1)', exact: true,
  })).toBeVisible()

  await expect(page.getByRole('tab', {
    name: 'Available (0)', exact: true,
  })).toBeVisible()

  await page.getByRole('tab', {
    name: 'Active (1)', exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await page.unroute('**/api/assignments/active')

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(page.getByRole('tab', {
    name: 'Active (0)', exact: true,
  })).toBeVisible()

  await page.getByRole('tab', {
    name: 'Available (1)', exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('VEH-18: assignment API failure and recovery', async ({ page }) => {
  const pattern = '**/api/assignments/active'

  await page.route(pattern, route =>
    route.fulfill({
      status: 500,
      json: { message: 'Synthetic assignment API failure' },
    })
  )

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(page.getByRole('alert')).toContainText(
    'Unable to load vehicles or active assignments.'
  )

  await page.unroute(pattern)

  await page.getByRole('button', {
    name: 'Refresh vehicles',
  }).click()

  await expect(
    page.getByText('Synthetic Renault Logan', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await expect(page.getByRole('tab', {
    name: 'Available (1)', exact: true,
  })).toBeVisible()
})
