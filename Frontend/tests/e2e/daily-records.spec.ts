
import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import type {
  DailyRecord,
  DailyRecordRequest,
} from '../../src/api/daily-records'

function localDate() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

async function openCollection(page: Page) {
  await page.getByRole('button', {
    name: 'Record Collection',
    exact: true,
  }).first().click()

  await expect(page.getByRole('dialog')).toBeVisible()
}

async function fillAmounts(
  page: Page,
  due: string,
  paid: string
) {
  await page.getByLabel('Agreed Rent Today (EGP)').fill(due)
  await page.getByLabel('Amount Received (EGP)').fill(paid)
}

async function saveRecord(page: Page) {
  await page.getByRole('button', {
    name: 'Save Daily Record',
    exact: true,
  }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(
    page.getByText('Daily record saved successfully.', {
      exact: true,
    })
  ).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  const assignments = [
    {
      assignmentId: 9901,
      vehicleId: 9901,
      driverId: 9901,
      driverName: 'Synthetic Driver A',
      vehicleName: 'Synthetic Vehicle A',
      startDateTime: '2025-01-01T00:00:00',
      endDateTime: null,
    },
    {
      assignmentId: 9902,
      vehicleId: 9902,
      driverId: 9902,
      driverName: 'Synthetic Driver B',
      vehicleName: 'Synthetic Vehicle B',
      startDateTime: '2025-01-01T00:00:00',
      endDateTime: null,
    },
    {
      assignmentId: 9903,
      vehicleId: 9903,
      driverId: 9903,
      driverName: 'Historical Driver',
      vehicleName: 'Historical Vehicle',
      startDateTime: '2024-01-01T00:00:00',
      endDateTime: '2024-12-31T23:59:59',
    },
  ]

  const agreements = assignments.map(assignment => ({
    agreementId: assignment.assignmentId,
    assignmentId: assignment.assignmentId,
    vehicleId: assignment.vehicleId,
    driverId: assignment.driverId,
    driverName: assignment.driverName,
    vehicleName: assignment.vehicleName,
    dailyRent: assignment.vehicleId === 9902 ? 800 : 600,
    weeklyOffDay: 'Not Fixed',
    startDate: assignment.startDateTime.slice(0, 10),
    endDate: assignment.endDateTime?.slice(0, 10) ?? null,
    notes: null,
  }))

  const records: DailyRecord[] = []

  function buildRecord(
    data: DailyRecordRequest,
    id: number
  ): DailyRecord {
    const agreement = agreements.find(
      item =>
        item.vehicleId === data.vehicleId &&
        item.startDate <= data.recordDate &&
        (!item.endDate || item.endDate >= data.recordDate)
    )!

    const due = data.rentDue ?? agreement.dailyRent

    return {
      dailyRecordId: id,
      vehicleId: data.vehicleId,
      agreementId: agreement.agreementId,
      driverId: agreement.driverId,
      vehicleName: agreement.vehicleName,
      driverName: agreement.driverName,
      recordDate: data.recordDate,
      dayStatus: data.dayStatus,
      agreementRate: agreement.dailyRent,
      rentDue: due,
      amountPaid: data.amountPaid,
      rentResponsibility: data.rentResponsibility,
      rentShortfall:
        data.rentResponsibility === 'Driver'
          ? Math.max(0, due - data.amountPaid)
          : 0,
      notes: data.notes,
      createdAt: new Date().toISOString(),
    }
  }

  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      const url = new URL(route.request().url())
      const path = url.pathname
      const method = route.request().method()

      if (path === '/api/auth/login') {
        return route.fulfill({
          json: {
            token: 'mock-daily-record-token',
            tokenType: 'Bearer',
            expiresAt: new Date(
              Date.now() + 3600000
            ).toISOString(),
            role: 'Owner',
          },
        })
      }

      if (
        path === '/api/dashboard' ||
        path === '/api/dashboard/revenue-forecast'
      ) {
        return route.fulfill({
          status: 503,
          json: { message: 'Dashboard not under test' },
        })
      }

      if (path === '/api/assignments' && method === 'GET') {
        return route.fulfill({ json: assignments })
      }

      if (path === '/api/agreements' && method === 'GET') {
        return route.fulfill({ json: agreements })
      }

      if (path === '/api/daily-records' && method === 'GET') {
        const from = url.searchParams.get('from')
        const to = url.searchParams.get('to')

        return route.fulfill({
          json: records.filter(record =>
            (!from || record.recordDate >= from) &&
            (!to || record.recordDate <= to)
          ),
        })
      }

      if (path === '/api/daily-records' && method === 'POST') {
        const data =
          route.request().postDataJSON() as DailyRecordRequest

        const record = buildRecord(data, 9901 + records.length)

        records.push(record)

        return route.fulfill({
          status: 201,
          json: record,
        })
      }

      if (
        path.startsWith('/api/daily-records/') &&
        method === 'PUT'
      ) {
        const id = Number(path.split('/').pop())

        const index = records.findIndex(
          record => record.dailyRecordId === id
        )

        if (index === -1) {
          return route.fulfill({
            status: 404,
            json: { message: 'Record not found' },
          })
        }

        const data =
          route.request().postDataJSON() as DailyRecordRequest

        records[index] = {
          ...buildRecord(data, id),
          createdAt: records[index].createdAt,
        }

        return route.fulfill({ json: records[index] })
      }

      return route.fulfill({
        status: 404,
        json: { message: 'Unmocked endpoint blocked' },
      })
    }
  )

  await page.goto('/login')

  await page.locator('input[type="password"]')
    .fill('mock-password')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await expect(page).toHaveURL(/\/dashboard$/)

  const navigationLink = page.getByRole('link', {
    name: 'Daily Records',
    exact: true,
  }).filter({ visible: true })

  const toggle = page.getByRole('button', {
    name: 'Toggle Sidebar',
    exact: true,
  }).filter({ visible: true })

  await expect(toggle).toBeVisible()

  if (await navigationLink.count() === 0) {
    await toggle.click()
  }

  await expect(navigationLink.first()).toBeVisible()
  await navigationLink.first().click()

  await expect(page).toHaveURL(/\/daily-records$/)

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toBeVisible()
})

test('DR-01: page loading and daily summary', async ({ page }) => {
  await expect(
    page.locator('section').getByRole('heading', {
  name: 'Daily Records',
  exact: true,
})
  ).toBeVisible()

  await expect(
    page.getByLabel('Collection Date')
  ).toHaveValue(localDate())

  await expect(
    page.getByText('0 of 2 recorded', { exact: true })
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Record Collection',
      exact: true,
    })
  ).toHaveCount(2)
})

test('DR-02: search vehicles and drivers', async ({ page }) => {
  const search = page.getByRole('textbox', {
    name: 'Search daily records',
  })

  await search.fill('Synthetic Driver A')

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toBeVisible()

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
  ).toHaveCount(0)

  await search.fill('Synthetic Vehicle B')

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
  ).toBeVisible()

  await search.fill('NOT-FOUND')

  await expect(
    page.getByText(
      'No daily records or eligible rental agreements found.'
    )
  ).toBeVisible()
})

test('DR-03: pending and recorded filters', async ({ page }) => {
  await openCollection(page)
  await fillAmounts(page, '600', '600')
  await saveRecord(page)

  await page.getByRole('tab', {
    name: 'Pending',
    exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toHaveCount(0)

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
  ).toBeVisible()

  await page.getByRole('tab', {
    name: 'Recorded',
    exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toBeVisible()

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
  ).toHaveCount(0)
})

test('DR-04: full rent collection', async ({ page }) => {
  await openCollection(page)

  await expect(
    page.getByLabel('Agreed Rent Today (EGP)')
  ).toHaveValue('600')

  await fillAmounts(page, '600', '600')

  const requestPromise = page.waitForRequest(request =>
    request.method() === 'POST' &&
    new URL(request.url()).pathname === '/api/daily-records'
  )

  await saveRecord(page)

  const request = await requestPromise

  expect(request.postDataJSON()).toMatchObject({
    vehicleId: 9901,
    rentDue: 600,
    amountPaid: 600,
    rentResponsibility: 'Driver',
  })

  await expect(
    page.getByText('1 of 2 recorded', { exact: true })
  ).toBeVisible()
})

test('DR-05: daily rent override', async ({ page }) => {
  await openCollection(page)
  await fillAmounts(page, '300', '300')

  const requestPromise = page.waitForRequest(request =>
    request.method() === 'POST' &&
    new URL(request.url()).pathname === '/api/daily-records'
  )

  await saveRecord(page)

  const request = await requestPromise

  expect(request.postDataJSON()).toMatchObject({
    rentDue: 300,
    amountPaid: 300,
  })

  await page.getByRole('button', {
    name: 'Edit Record',
    exact: true,
  }).click()

  await expect(
    page.getByLabel('Agreed Rent Today (EGP)')
  ).toHaveValue('300')

  await expect(
    page.getByLabel('Amount Received (EGP)')
  ).toHaveValue('300')
})

test('DR-06: partial payment and shortfall', async ({ page }) => {
  await openCollection(page)
  await fillAmounts(page, '600', '400')

  const shortfall = page.getByRole('dialog')
    .getByText('Daily Rent Shortfall', { exact: true })
    .locator('..')

  await expect(shortfall).toContainText(/200[.,]00/)

  await saveRecord(page)

  await expect(
    page.getByText('1 of 2 recorded', { exact: true })
  ).toBeVisible()
})

test('DR-07: prevent overpayment', async ({ page }) => {
  await openCollection(page)
  await fillAmounts(page, '600', '700')

  await expect(
    page.getByText(
      'Amount received cannot exceed agreed rent.',
      { exact: true }
    )
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Save Daily Record',
      exact: true,
    })
  ).toBeDisabled()
})

test('DR-08: company responsibility', async ({ page }) => {
  await openCollection(page)

  await fillAmounts(page, '600', '0')

  await page.getByLabel('Rent Responsibility')
    .selectOption('Company')

  await expect(
    page.getByText('No driver debt will be created.')
  ).toBeVisible()

  const shortfall = page.getByRole('dialog')
    .getByText('Daily Rent Shortfall', { exact: true })
    .locator('..')

  await expect(shortfall).toContainText(/0[.,]00/)

  const requestPromise = page.waitForRequest(request =>
    request.method() === 'POST' &&
    new URL(request.url()).pathname === '/api/daily-records'
  )

  await saveRecord(page)

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    rentResponsibility: 'Company',
    amountPaid: 0,
  })
})

test('DR-09: edit existing record', async ({ page }) => {
  await openCollection(page)
  await fillAmounts(page, '600', '300')
  await saveRecord(page)

  await page.getByRole('button', {
    name: 'Edit Record',
    exact: true,
  }).click()

  await page.getByLabel('Amount Received (EGP)').fill('500')

  const requestPromise = page.waitForRequest(request =>
    request.method() === 'PUT' &&
    new URL(request.url()).pathname === '/api/daily-records/9901'
  )

  await page.getByRole('button', {
    name: 'Save Changes',
    exact: true,
  }).click()

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    vehicleId: 9901,
    rentDue: 600,
    amountPaid: 500,
  })

  await expect(
    page.getByText('Daily record updated successfully.')
  ).toBeVisible()

  await expect(
    page.getByText('1 of 2 recorded', { exact: true })
  ).toBeVisible()
})

test('DR-10: historical rental agreements', async ({ page }) => {
  await page.getByLabel('Collection Date').fill('2024-06-15')

  await expect(
    page.getByText('Historical Driver', { exact: true })
  ).toBeVisible()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toHaveCount(0)

  await expect(
    page.getByText('0 of 1 recorded', { exact: true })
  ).toBeVisible()

  await openCollection(page)
  await fillAmounts(page, '600', '600')

  const requestPromise = page.waitForRequest(request =>
    request.method() === 'POST' &&
    new URL(request.url()).pathname === '/api/daily-records'
  )

  await saveRecord(page)

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    vehicleId: 9903,
    recordDate: '2024-06-15',
  })
})

test('DR-11: API failure and recovery', async ({ page }) => {
  const matcher = (url: URL) =>
    url.pathname === '/api/daily-records'

  await page.route(matcher, async route => {
    await route.fulfill({
      status: 503,
      json: { message: 'Synthetic service unavailable' },
    })
  })

  await page.getByRole('button', {
    name: 'Refresh',
    exact: true,
  }).click()

  await expect(
    page.getByRole('alert').filter({ visible: true }).first()
  ).toBeVisible()

  await page.unroute(matcher)

  await page.getByRole('button', {
    name: 'Refresh',
    exact: true,
  }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
  ).toBeVisible()
})

test('DR-12: responsive layout', async ({ page }) => {
  const fitsViewport = await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1
  )

  expect(fitsViewport).toBe(true)

  await openCollection(page)

  await expect(
    page.getByLabel('Agreed Rent Today (EGP)')
  ).toBeVisible()

  await expect(
    page.getByLabel('Amount Received (EGP)')
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Save Daily Record',
      exact: true,
    })
  ).toBeVisible()
})
