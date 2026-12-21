import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const assignments = [
    {
      assignmentId: 9901,
      vehicleId: 9901,
      driverId: 9901,
      driverName: 'Synthetic Driver A',
      vehicleName: 'Synthetic Vehicle A',
      startDateTime: '2025-01-01T00:00:00',
      endDateTime: null as string | null,
    },
  ]

  const vehicles = [
    { vehicleId: 9901, brand: 'Synthetic', model: 'Vehicle A', isArchived: false },
    { vehicleId: 9902, brand: 'Synthetic', model: 'Vehicle B', isArchived: false },
    { vehicleId: 9903, brand: 'Synthetic', model: 'Archived Vehicle', isArchived: true },
  ]

  const drivers = [
    { driverId: 9901, fullName: 'Synthetic Driver A', isArchived: false },
    { driverId: 9902, fullName: 'Synthetic Driver B', isArchived: false },
    { driverId: 9903, fullName: 'Archived Driver', isArchived: true },
  ]

  const agreements = [{
    agreementId: 9901,
    assignmentId: 9901,
    vehicleId: 9901,
    driverId: 9901,
    driverName: 'Synthetic Driver A',
    vehicleName: 'Synthetic Vehicle A',
    dailyRent: 700,
    weeklyOffDay: 'Friday',
    startDate: '2025-01-01',
    endDate: null,
    notes: null,
  }]

  await page.route(url => url.pathname.startsWith('/api/'), async route => {
    const path = new URL(route.request().url()).pathname
    const method = route.request().method()

    if (path === '/api/auth/login') {
      return route.fulfill({
        json: {
          token: 'mock-assignment-token',
          tokenType: 'Bearer',
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
          role: 'Owner',
        },
      })
    }

    if (path === '/api/dashboard' ||
        path === '/api/dashboard/revenue-forecast') {
      return route.fulfill({ status: 503, json: { message: 'Dashboard not under test' } })
    }

    if (path === '/api/vehicles') {
      return route.fulfill({ json: vehicles })
    }

    if (path === '/api/drivers') {
      return route.fulfill({ json: drivers })
    }

    if (path === '/api/agreements/active') {
      return route.fulfill({ json: agreements })
    }

    if (path === '/api/agreements/assignment/9901') {
      return route.fulfill({ json: agreements })
    }

    if (path === '/api/assignments' && method === 'GET') {
      return route.fulfill({ json: assignments })
    }

    if (path === '/api/assignments' && method === 'POST') {
      const data = route.request().postDataJSON()

      const assignment = {
        ...data,
        assignmentId: 9902,
        driverName: 'Synthetic Driver B',
        vehicleName: 'Synthetic Vehicle B',
        endDateTime: null,
      }

      assignments.push(assignment)

      return route.fulfill({ status: 201, json: assignment })
    }

    if (path === '/api/assignments/9902/end' && method === 'PUT') {
      const assignment = assignments.find(a => a.assignmentId === 9902)!

      assignment.endDateTime = route.request().postDataJSON().endDateTime

      return route.fulfill({ json: assignment })
    }

    return route.fulfill({
      status: 404,
      json: { message: 'Unmocked endpoint blocked' },
    })
  })

  await page.goto('/login')
  await page.locator('input[type="password"]').fill('mock-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  const navigationLink = page.getByRole('link', {
    name: 'Assignments',
    exact: true,
  }).filter({ visible: true })

  await expect(page.getByRole('button', {
    name: /^Toggle sidebar$/i,
    exact: true,
  }).filter({ visible: true })).toBeVisible()

  if (await navigationLink.count() === 0) {
    await page.getByRole('button', {
      name: /^Toggle sidebar$/i,
      exact: true,
    }).filter({ visible: true }).click()
  }

  await expect(navigationLink.first()).toBeVisible()
  await navigationLink.first().click()

  await expect(page).toHaveURL(/\/assignments$/)

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('ASN-01: assignments loading and search', async ({ page }) => {
  const search = page.getByRole('textbox', { name: 'Search assignments' })

  await search.fill('NOT-FOUND')
  await expect(page.getByText('No assignments found.')).toBeVisible()

  await search.fill('Synthetic Driver A')

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('ASN-02: unavailable resources excluded', async ({ page }) => {
  await page.getByRole('button', { name: 'New Assignment' }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.locator('#assignment-vehicle option')).toHaveCount(2)
  await expect(dialog.locator('#assignment-driver option')).toHaveCount(2)

  await expect(dialog.locator('#assignment-vehicle option[value="9902"]')).toHaveCount(1)
  await expect(dialog.locator('#assignment-driver option[value="9902"]')).toHaveCount(1)
})

test('ASN-03: create and end assignment', async ({ page }) => {
  await page.getByRole('button', { name: 'New Assignment' }).click()

  const dialog = page.getByRole('dialog')

  await dialog.locator('#assignment-vehicle').selectOption('9902')
  await dialog.locator('#assignment-driver').selectOption('9902')
  await dialog.locator('#assignment-start').fill('2025-02-01T09:00')

  await dialog.getByRole('button', { name: 'Create Assignment' }).click()

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await page.getByRole('textbox', { name: 'Search assignments' }).fill('Synthetic Driver B')

  await page.getByRole('button', { name: 'End Assignment', exact: true }).click()

  await dialog.locator('#assignment-end').fill('2025-02-02T09:00')
  await dialog.getByRole('button', { name: 'Confirm End Assignment' }).click()

  await expect(dialog).not.toBeVisible()

  await page.getByRole('tab', { name: 'Ended', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('ASN-04: active agreement prevents ending assignment', async ({ page }) => {
  await page.getByRole('button', { name: 'End Assignment', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByRole('alert')).toContainText(
    'End the active rental agreement before ending this assignment.'
  )

  await expect(dialog.getByRole('button', {
    name: 'Confirm End Assignment',
  })).toBeDisabled()
})

test('ASN-05: agreement history preserved in details', async ({ page }) => {
  await page.getByRole('button', { name: 'Details', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByRole('heading', { name: 'Rental Agreement History', exact: true })).toBeVisible()
  await expect(dialog.getByText('Agreement #9901', { exact: true })).toBeVisible()
})

test('ASN-06: overlapping assignment rejected', async ({ page }) => {
  await page.route('**/api/assignments', async route => {
    if (route.request().method() === 'POST') {
      return route.fulfill({
        status: 409,
        json: { message: 'Vehicle assignment dates overlap.' },
      })
    }

    return route.fallback()
  })

  await page.getByRole('button', { name: 'New Assignment' }).click()

  const dialog = page.getByRole('dialog')

  await dialog.locator('#assignment-vehicle').selectOption('9902')
  await dialog.locator('#assignment-driver').selectOption('9902')
  await dialog.locator('#assignment-start').fill('2025-02-01T09:00')

  await dialog.getByRole('button', { name: 'Create Assignment' }).click()

  await expect(dialog.getByRole('alert')).toContainText(
    'Vehicle assignment dates overlap.'
  )

  await expect(dialog).toBeVisible()
})

test('ASN-07: viewport overflow', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  )).toBeLessThanOrEqual(1)
})
