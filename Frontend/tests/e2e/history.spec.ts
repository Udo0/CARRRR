import { test, expect } from '@playwright/test'
import type { Vehicle } from '../../src/api/vehicles'
import type { Driver, DriverHistory } from '../../src/api/drivers'
import type { VehicleHistory } from '../../src/api/history'

const vehicle: Vehicle = {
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

const archived: Vehicle = {
  ...vehicle,
  vehicleId: 9902,
  brand: 'Synthetic Nissan',
  model: 'Sunny',
  licensePlate: 'DEMO-9902',
  isArchived: true,
  archivedAt: '2026-11-01',
}

const driver: Driver = {
  driverId: 9801,
  fullName: 'Synthetic Driver',
  mobileNumber: '00000000000',
  nationalId: null,
  address: null,
  emergencyContact: null,
  licenseNumber: 'DEMO-LICENSE',
  licenseExpiryDate: '2099-12-31',
  isArchived: false,
  archivedAt: null,
}

const assignment = {
  assignmentId: 9701,
  vehicleId: vehicle.vehicleId,
  driverId: driver.driverId,
  vehicleName: 'Synthetic Renault Logan',
  driverName: driver.fullName,
  startDateTime: '2026-12-01T08:00:00',
  endDateTime: null,
}

const agreement = {
  agreementId: 9601,
  assignmentId: assignment.assignmentId,
  vehicleId: vehicle.vehicleId,
  driverId: driver.driverId,
  vehicleName: assignment.vehicleName,
  driverName: driver.fullName,
  dailyRent: 750,
  weeklyOffDay: 'Friday',
  startDate: '2026-12-01',
  endDate: null,
  notes: null,
}

const vehicleHistory: VehicleHistory = {
  vehicle,
  assignments: [assignment],
  agreements: [agreement],
  dailyRecords: [
    {
      dailyRecordId: 9501,
      vehicleId: vehicle.vehicleId,
      driverId: driver.driverId,
      agreementId: agreement.agreementId,
      vehicleName: assignment.vehicleName,
      driverName: driver.fullName,
      recordDate: '2026-12-16',
      dayStatus: 'Working Day',
      agreementRate: 750,
      rentDue: 750,
      amountPaid: 600,
      rentResponsibility: 'Driver',
      rentShortfall: 150,
      notes: 'Synthetic newest collection',
      createdAt: '2026-12-16T18:00:00',
    },
    {
      dailyRecordId: 9502,
      vehicleId: vehicle.vehicleId,
      driverId: driver.driverId,
      agreementId: agreement.agreementId,
      vehicleName: assignment.vehicleName,
      driverName: driver.fullName,
      recordDate: '2026-12-05',
      dayStatus: 'Working Day',
      agreementRate: 750,
      rentDue: 750,
      amountPaid: 750,
      rentResponsibility: 'Driver',
      rentShortfall: 0,
      notes: 'Synthetic older collection',
      createdAt: '2026-12-05T18:00:00',
    },
  ],
  expenses: [{
    expenseId: 9401,
    vehicleId: vehicle.vehicleId,
    vehicleName: assignment.vehicleName,
    expenseDate: '2026-12-10',
    expenseCategory: 'Maintenance',
    description: 'Synthetic oil service',
    totalAmount: 500,
    totalPaid: 300,
    companyPaid: 300,
    driverPaid: 0,
    ownerPaid: 0,
    remainingAmount: 200,
    totalAllocated: 500,
    unallocatedAmount: 0,
    notes: null,
    createdAt: '2026-12-10T10:00:00',
    payments: [{
      expensePaymentId: 9301,
      expenseId: 9401,
      paymentDateTime: '2026-12-18T10:00:00',
      paidByParty: 'Company',
      paidByDriverId: null,
      paidByOwnerId: null,
      amount: 300,
      paymentMethod: 'Cash',
      notes: 'Synthetic expense payment',
    }],
    allocations: [],
  }],
}

const driverHistory: DriverHistory = {
  driver,
  assignments: [assignment],
  agreements: [agreement],
  dailyRecords: vehicleHistory.dailyRecords,
  debtBalance: {
    driverId: driver.driverId,
    fullName: driver.fullName,
    balance: 650,
    status: 'DriverOwesCompany',
    alertLevel: 'Yellow',
  },
  debtTransactions: [{
    transactionId: 9201,
    driverId: driver.driverId,
    transactionDate: '2026-12-16',
    transactionType: 'DriverOwesCompany',
    amount: 150,
    reason: 'Synthetic rent adjustment',
    notes: null,
    sourceType: 'DailyRecord',
    sourceDailyRecordId: 9501,
    createdAt: '2026-12-16T18:00:00',
  }],
}

test.beforeEach(async ({ page, context }) => {
  let archivedAttempts = 0

  await context.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname

    if (!path.startsWith('/api/'))
      return route.continue()

    switch (path) {
      case '/api/auth/login':
        return route.fulfill({
          json: {
            token: 'mock-history-token',
            tokenType: 'Bearer',
            expiresAt: new Date(
              Date.now() + 3600000
            ).toISOString(),
            role: 'Owner',
          },
        })

      case '/api/dashboard':
        return route.fulfill({
          json: {
            monthStart: '2026-12-01',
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
            year: 2026,
            month: 12,
            asOfDate: '2026-12-16',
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

      case '/api/vehicles':
        return route.fulfill({
          json: [vehicle, archived],
        })

      case '/api/drivers':
        return route.fulfill({
          json: [driver],
        })

      case '/api/history/vehicle/9901':
        return route.fulfill({
          json: vehicleHistory,
        })

      case '/api/history/driver/9801':
        return route.fulfill({
          json: driverHistory,
        })

      case '/api/history/vehicle/9902':
        archivedAttempts++

        if (archivedAttempts === 1) {
          return route.fulfill({
            status: 500,
            json: { message: 'Synthetic test failure' },
          })
        }

        return route.fulfill({
          json: {
            vehicle: archived,
            assignments: [],
            agreements: [],
            dailyRecords: [],
            expenses: [],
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

  // Navigate without resetting the in-memory session.
  await page.evaluate(() => {
    window.history.pushState(
      window.history.state,
      '',
      '/history'
    )

    window.dispatchEvent(
      new PopStateEvent('popstate')
    )
  })

  await expect(
    page.getByRole('button', {
      name: 'Vehicle History',
      exact: true,
    })
  ).toBeVisible()
})

test('vehicle history supports date, category and search filters', async ({
  page,
}) => {
  await page.getByLabel('Vehicle', {
    exact: true,
  }).selectOption('9901')

  await expect(page.getByRole('article')).toHaveCount(6)

  await page.getByLabel('From date').fill('2026-12-15')
  await page.getByLabel('To date').fill('2026-12-20')

  await expect(page.getByRole('article')).toHaveCount(2)

  await expect(
    page.getByText('Synthetic older collection', {
      exact: false,
    })
  ).toHaveCount(0)

  await page.getByLabel('Record type')
    .selectOption('payment')

  await expect(page.getByRole('article')).toHaveCount(1)

  await expect(
    page.getByText('Synthetic expense payment', {
      exact: false,
    })
  ).toBeVisible()

  await page.getByLabel('Search records')
    .fill('no-match-test')

  await expect(page.getByText('No records.', {
    exact: true,
  })).toBeVisible()

  await page.getByRole('button', {
    name: 'Clear filters',
  }).click()

  await expect(page.getByRole('article')).toHaveCount(6)
})

test('driver history preserves current balance while filtering transactions', async ({
  page,
}) => {
  await page.getByRole('button', {
    name: 'Driver History',
    exact: true,
  }).click()

  await page.getByLabel('Driver', {
    exact: true,
  }).selectOption('9801')

  await expect(page.getByRole('article')).toHaveCount(5)

  await expect(
    page.getByText('Current balance', { exact: true })
  ).toBeVisible()

  await page.getByLabel('Record type')
    .selectOption('debt')

  await expect(page.getByRole('article')).toHaveCount(1)

  await expect(
    page.getByText('Synthetic rent adjustment', {
      exact: true,
    })
  ).toBeVisible()

  await page.getByLabel('From date').fill('2026-12-20')

  await expect(page.getByText('No records.', {
    exact: true,
  })).toBeVisible()

  await expect(page.getByText('Current balance', {
    exact: true,
  })).toBeVisible()
})

test('archived history handles errors and retry', async ({
  page,
}) => {
  await page.getByLabel('Vehicle', {
    exact: true,
  }).selectOption('9902')

  await expect(
    page.getByText('Unable to load history.', {
      exact: true,
    })
  ).toBeVisible()

  await page.getByRole('button', {
    name: 'Retry History',
  }).click()

  await expect(page.getByText('No records.', {
    exact: true,
  })).toBeVisible()
})