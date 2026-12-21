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

    if (path === '/api/assignments/active') {
      return route.fulfill({
        json: assignments.filter(a => a.endDateTime === null),
      })
    }

    if (path === '/api/agreements' && method === 'GET') {
      return route.fulfill({ json: agreements })
    }

    if (path === '/api/agreements/9901' && method === 'GET') {
      return route.fulfill({ json: agreements[0] })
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
    name: 'Agreements',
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

  await expect(page).toHaveURL(/\/agreements$/)

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})


test('AGR-01: agreements loading and search', async ({ page }) => {
  const search = page.getByRole('textbox', {
    name: 'Search agreements',
  })

  await expect(search).toBeVisible()

  await search.fill('NOT-FOUND')

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toHaveCount(0)

  await search.fill('Synthetic Driver A')

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('AGR-02: active agreement filtering', async ({ page }) => {
  await page.getByRole('tab', { name: 'Ended', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toHaveCount(0)

  await page.getByRole('tab', { name: 'Active', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('AGR-03: duplicate active agreement prevented', async ({ page }) => {
  await page.getByRole('button', { name: 'New Agreement', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByRole('button', {
    name: 'Create Agreement', exact: true,
  })).toBeDisabled()
})

test('AGR-04: agreement details and history', async ({ page }) => {
  await page.getByRole('button', { name: 'Details', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await expect(dialog.getByRole('heading', {
    name: 'Agreement #9901', exact: true,
  })).toBeVisible()

  await expect(dialog.getByRole('heading', {
    name: 'Agreement History', exact: true,
  })).toBeVisible()
})

test('AGR-05: viewport overflow', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))

  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  )).toBeLessThanOrEqual(1)
})

test('AGR-06: create rental agreement', async ({ page }) => {
  const assignment = {
    assignmentId: 9902,
    vehicleId: 9902,
    driverId: 9902,
    driverName: 'Synthetic Driver B',
    vehicleName: 'Synthetic Vehicle B',
    startDateTime: '2025-01-01T00:00:00',
    endDateTime: null,
  }

  let created: Record<string, unknown> | null = null

  await page.route('**/api/assignments/active', route =>
    route.fulfill({ json: [assignment] })
  )

  await page.route('**/api/agreements', async route => {
    if (route.request().method() === 'POST') {
      const data = route.request().postDataJSON()

      expect(data.assignmentId).toBe(9902)
      expect(data.dailyRent).toBe(750)

      created = {
        ...assignment,
        ...data,
        agreementId: 9902,
        endDate: null,
      }

      return route.fulfill({ status: 201, json: created })
    }

    return route.fulfill({
      json: created ? [created] : [],
    })
  })

  await page.getByRole('button', { name: 'Refresh', exact: true }).click()

  await page.getByRole('button', { name: 'New Agreement', exact: true }).click()

  const dialog = page.getByRole('dialog')

  await dialog.getByLabel('Active Assignment').selectOption('9902')
  await dialog.getByLabel('Daily Rent (EGP)').fill('750')
  await dialog.getByLabel('Start Date', { exact: true }).fill('2025-02-01')

  await dialog.getByRole('button', {
    name: 'Create Agreement', exact: true,
  }).click()

  await expect(dialog).not.toBeVisible()

  await expect(
    page.getByText('Synthetic Driver B', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('AGR-07: renew agreement and preserve previous contract', async ({ page }) => {
  const original = {
    agreementId: 9901,
    assignmentId: 9901,
    vehicleId: 9901,
    driverId: 9901,
    driverName: 'Synthetic Driver A',
    vehicleName: 'Synthetic Vehicle A',
    dailyRent: 700,
    weeklyOffDay: 'Friday',
    startDate: '2025-01-01',
    endDate: null as string | null,
    notes: null,
  }

  let records = [original]

  await page.route('**/api/agreements', route =>
    route.fulfill({ json: records })
  )

  await page.route('**/api/agreements/9901/renew', async route => {
    const data = route.request().postDataJSON()

    expect(data.dailyRent).toBe(850)
    expect(data.startDate).toBe('2025-02-01')

    original.endDate = '2025-01-31'

    const renewed = {
      ...original,
      ...data,
      agreementId: 9902,
      endDate: null,
    }

    records = [original, renewed]

    return route.fulfill({ json: renewed })
  })

  await page.getByRole('button', {
    name: 'Details', exact: true,
  }).click()

  await page.getByRole('dialog').getByRole('button', {
    name: 'Renew Agreement', exact: true,
  }).click()

  const dialog = page.getByRole('dialog', { name: 'Renew Agreement', exact: true })

  await dialog.getByLabel('Daily Rent (EGP)').fill('850')
  await dialog.getByLabel('Start Date', { exact: true }).fill('2025-02-01')

  await dialog.getByRole('button', {
    name: 'Confirm Renewal', exact: true,
  }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('tab', { name: 'Ended', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()

  await page.getByRole('tab', { name: 'Active', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})

test('AGR-08: end rental agreement', async ({ page }) => {
  const agreement = {
    agreementId: 9901,
    assignmentId: 9901,
    vehicleId: 9901,
    driverId: 9901,
    driverName: 'Synthetic Driver A',
    vehicleName: 'Synthetic Vehicle A',
    dailyRent: 700,
    weeklyOffDay: 'Friday',
    startDate: '2025-01-01',
    endDate: null as string | null,
    notes: null,
  }

  await page.route('**/api/agreements', route =>
    route.fulfill({ json: [agreement] })
  )

  await page.route('**/api/agreements/9901/end', async route => {
    const data = route.request().postDataJSON()

    expect(data.endDate).toBe('2025-02-01')

    agreement.endDate = data.endDate

    return route.fulfill({ json: agreement })
  })

  await page.getByRole('button', {
    name: 'Details', exact: true,
  }).click()

  await page.getByRole('dialog').getByRole('button', {
    name: 'End Agreement', exact: true,
  }).click()

  const dialog = page.getByRole('dialog', { name: 'End Agreement?', exact: true })

  await dialog.getByLabel('End Date', { exact: true }).fill('2025-02-01')

  await dialog.getByRole('button', {
    name: 'Confirm End Agreement', exact: true,
  }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('tab', { name: 'Ended', exact: true }).click()

  await expect(
    page.getByText('Synthetic Driver A', { exact: true })
      .filter({ visible: true })
  ).toBeVisible()
})
