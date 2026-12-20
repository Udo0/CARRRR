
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
    name: /^Toggle sidebar$/i,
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

test.describe('QUICK-87', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('full collection advances once and resets the form', async ({ page }) => {
    const requests: DailyRecordRequest[] = []
    page.on('request', request => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/daily-records') {
        requests.push(request.postDataJSON() as DailyRecordRequest)
      }
    })
    const nav = page.getByTestId('mobile-navigation')
    await nav.locator('a[href="/daily-records"]').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('#quick-vehicle')).toHaveValue('9901')
    await dialog.getByRole('button', { name: 'Full rent', exact: true }).click()
    await expect(dialog.locator('#amount-paid')).toHaveValue('600')
    expect(requests).toHaveLength(0)
    await dialog.getByRole('button', { name: 'Save and next' }).click()
    await expect(dialog.locator('#quick-vehicle')).toHaveValue('9902')
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      vehicleId: 9901, amountPaid: 600, rentDue: 600, recordDate: localDate(),
    })
    await expect(dialog.locator('#amount-paid')).toHaveValue('')
    await expect(dialog.locator('#quick-vehicle option')).toHaveCount(1)
    await dialog.getByRole('button', { name: 'No payment' }).click()
    await expect(dialog.locator('#amount-paid')).toHaveValue('0')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toHaveCount(0)
    expect(requests).toHaveLength(1)
  })

  test('Arabic entry preserves values on rejected save', async ({ page }) => {
    await page.locator('header span[lang="ar"]').click()
    await page.getByTestId('mobile-navigation').locator('a[href="/daily-records"]').click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('تحصيل سريع', { exact: true })).toBeVisible()
    await dialog.locator('#quick-vehicle').selectOption('9902')
    await dialog.getByRole('button', { name: 'تحصيل كامل' }).click()
    await expect(dialog.locator('#amount-paid')).toHaveValue('800')
    await page.route(url => url.pathname === '/api/daily-records', route =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 409, json: { message: 'Synthetic conflict' } })
        : route.fallback()
    )
    await dialog.getByRole('button', { name: 'حفظ وتسجيل التالي' }).click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.locator('#quick-vehicle')).toHaveValue('9902')
    await expect(dialog.locator('#amount-paid')).toHaveValue('800')
  })
})


test.describe('DASHBOARD-87', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const language of ['en', 'ar'] as const) {
    test('Quick actions - ' + language, async ({ page }) => {
      const nav = page.getByTestId('mobile-navigation')

      await nav.locator('a[href="/dashboard"]').click()

      await expect(page).toHaveURL(/\/dashboard$/)

      if (language === 'ar') {
        await page.locator('header span[lang="ar"]').click()
      }

      const actions = page.getByTestId('dashboard-quick-actions')

      await expect(actions).toBeVisible()

      await expect(actions.getByRole('link')).toHaveCount(2)

      await expect(actions).toHaveCSS(
        'direction',
        language === 'ar' ? 'rtl' : 'ltr'
      )

      const collect = actions.locator('a[href="/daily-records"]')

      await expect(collect).toBeVisible()

      await collect.click()

      await expect(page).toHaveURL(/\/daily-records$/)

      const dialog = page.getByRole('dialog')

      await expect(dialog).toBeVisible()

      await expect(
        dialog.locator('#quick-vehicle')
      ).toHaveValue('9901')

      await page.keyboard.press('Escape')

      await expect(dialog).toBeHidden()

      await nav.locator('a[href="/dashboard"]').click()

      await actions.locator('a[href="/expenses"]').click()

      await expect(page).toHaveURL(/\/expenses$/)
    })
  }
})


test.describe('RESPONSIVE-87', () => {
  const screens = [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ]

  for (const screen of screens) {
    for (const language of ['en', 'ar'] as const) {

      test(
        'Mobile forms ' + screen.width + 'px - ' + language,
        async ({ page }) => {

          await page.setViewportSize(screen)

          if (language === 'ar') {
            await page.locator('header span[lang="ar"]').click()
          }

          await expect(page.locator('html')).toHaveAttribute(
            'dir',
            language === 'ar' ? 'rtl' : 'ltr'
          )

          const nav = page.getByTestId('mobile-navigation')

          await expect(nav).toBeVisible()

          const pageFits = await page.evaluate(() =>
            document.documentElement.scrollWidth <=
            window.innerWidth + 1
          )

          expect(pageFits).toBe(true)

          await nav.locator('a[href="/daily-records"]').click()

          const dialog = page.getByRole('dialog')

          await expect(dialog).toBeVisible()

          const amount = dialog.locator('#amount-paid')

          await expect(amount).toBeVisible()

          await expect(amount).toHaveAttribute(
            'inputmode',
            'decimal'
          )

          const fontSize = await amount.evaluate(element =>
            parseFloat(getComputedStyle(element).fontSize)
          )

          expect(fontSize).toBeGreaterThanOrEqual(16)

          await expect.poll(async () => {
            return amount.evaluate(element =>
              element.getBoundingClientRect().height + 0.001
            )
          }, {
            timeout: 3000,
            intervals: [100, 200, 300, 500],
          }).toBeGreaterThanOrEqual(44)

          await expect.poll(async () => {
            return dialog.evaluate(element => {
              const rect = element.getBoundingClientRect()

              return (
                rect.left >= -1 &&
                rect.top >= -1 &&
                rect.right <= window.innerWidth + 1 &&
                rect.bottom <= window.innerHeight + 1
              )
            })
          }).toBe(true)

          const horizontalOverflow = await dialog.evaluate(
            element => element.scrollWidth > element.clientWidth + 1
          )

          expect(horizontalOverflow).toBe(false)

          await amount.fill('400')

          await expect(amount).toHaveValue('400')

          const saveButton = dialog.locator(
            'button[type="submit"]'
          ).first()

          await saveButton.scrollIntoViewIfNeeded()

          await expect(saveButton).toBeVisible()
          await expect(saveButton).toBeInViewport()

          await page.keyboard.press('Escape')

          await expect(dialog).toBeHidden()

          await expect(nav).toBeVisible()
        }
      )
    }
  }
})


test.describe('DIALOG-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  for (const language of ['en', 'ar'] as const) {
    test('Close button direction - ' + language, async ({ page }) => {

      if (language === 'ar') {
        await page.locator('header span[lang="ar"]').click()
      }

      await page.getByTestId('mobile-navigation')
        .locator('a[href="/daily-records"]')
        .click()

      const dialog = page.getByRole('dialog')

      await expect(dialog).toBeVisible()

      const closeButton = dialog.getByRole('button', {
        name: language === 'ar' ? 'إغلاق' : 'Close',
        exact: true,
      })

      await expect(closeButton).toBeVisible()

      await expect.poll(async () => {
        const dialogBox = await dialog.boundingBox()
        const buttonBox = await closeButton.boundingBox()

        if (!dialogBox || !buttonBox) return false

        const center = dialogBox.x + dialogBox.width / 2
        const buttonCenter = buttonBox.x + buttonBox.width / 2

        return language === 'ar'
          ? buttonCenter < center
          : buttonCenter > center
      }).toBe(true)

      await closeButton.click()

      await expect(dialog).toBeHidden()
    })
  }
})

test.describe('SAFEAREA-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  async function simulateInsets(
    page: Page,
    insets: {
      top: number
      bottom: number
      left: number
      right: number
    }
  ) {
    const count = await page.evaluate(values => {
      let changes = 0

      function updateRules(rules: CSSRuleList) {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule) {
            const original = rule.style.cssText

            const updated = original.replace(
              /env\(\s*safe-area-inset-(top|bottom|left|right)\s*(?:,[^)]*)?\)/g,
              (_, side: keyof typeof values) => {
                changes++
                return values[side] + 'px'
              }
            )

            if (updated !== original) {
              rule.style.cssText = updated
            }
          }

          if ('cssRules' in rule) {
            updateRules(
              (rule as CSSGroupingRule).cssRules
            )
          }
        }
      }

      for (const sheet of Array.from(document.styleSheets)) {
        updateRules(sheet.cssRules)
      }

      return changes
    }, insets)

    expect(count).toBeGreaterThan(0)

    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise<void>(resolve =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve())
        )
      )
    })
  }

  for (const language of ['en', 'ar'] as const) {

    test('LANDSCAPE-FINAL-87 - ' + language, async ({ page }) => {

      if (language === 'ar') {
        await page.locator('header span[lang="ar"]').click()
      }

      await page.setViewportSize({
        width: 844,
        height: 390,
      })

      await expect(
        page.getByTestId('mobile-navigation')
      ).toHaveCount(0)

      const sidebar = page.locator(
        '[data-slot="sidebar-container"]'
      )

      const wrapper = page.locator(
        '[data-slot="sidebar"][data-state]'
      )

      const trigger = page.locator(
        'header [data-slot="sidebar-trigger"]'
      )

      await expect(sidebar).toBeVisible()
      await expect(trigger).toBeVisible()

      await simulateInsets(page, {
        top: 0,
        bottom: 21,
        left: 59,
        right: 59,
      })

      await expect(page.locator('html')).toHaveAttribute(
        'dir',
        language === 'ar' ? 'rtl' : 'ltr'
      )

      await expect(sidebar).toHaveAttribute(
        'data-side',
        language === 'ar' ? 'right' : 'left'
      )

      async function verifySidebar(
        state: 'expanded' | 'collapsed'
      ) {
        await expect(wrapper).toHaveAttribute('data-state', state)

        const expectedWidth =
          state === 'expanded' ? 283 : 107

        const measure = () => sidebar.evaluate(element => {
          const box = element.getBoundingClientRect()
          const style = getComputedStyle(element)

          const gap = document.querySelector(
            '[data-slot="sidebar-gap"]'
          )

          const inner = element.querySelector(
            '[data-slot="sidebar-inner"]'
          )

          const footer = element.querySelector(
            '[data-slot="sidebar-footer"]'
          )

          if (!gap || !inner || !footer) {
            throw new Error('Sidebar structure missing')
          }

          const innerBox = inner.getBoundingClientRect()
          const footerBox = footer.getBoundingClientRect()

          return {
            width: Math.round(box.width),
            gapWidth: Math.round(
              gap.getBoundingClientRect().width
            ),
            paddingLeft: parseFloat(style.paddingLeft),
            paddingRight: parseFloat(style.paddingRight),
            paddingBottom: parseFloat(style.paddingBottom),
            innerLeft: Math.round(innerBox.left),
            innerRight: Math.round(innerBox.right),
            footerBottom: Math.round(footerBox.bottom),
            sidebarOverflow:
              element.scrollWidth > element.clientWidth + 1,
            pageOverflow:
              document.documentElement.scrollWidth >
              window.innerWidth + 1,
          }
        })

        await expect.poll(async () => {
          const result = await measure()
          return result.width
        }).toBe(expectedWidth)

        await expect.poll(async () => {
          const result = await measure()
          return result.gapWidth
        }).toBe(expectedWidth)

        await sidebar.evaluate(async element => {
          await Promise.allSettled(
            element.getAnimations({ subtree: true })
              .filter(animation =>
                animation.effect?.getComputedTiming().iterations !== Infinity
              )
              .map(animation => animation.finished)
          )
        })

        const result = await measure()

        console.log(
          '\n' + language.toUpperCase() +
          ' - ' + state.toUpperCase()
        )

        console.log(JSON.stringify(result, null, 2))

        expect(result.paddingBottom).toBe(21)

        if (language === 'ar') {
          expect(result.paddingRight).toBe(59)
          expect(result.innerRight).toBeLessThanOrEqual(786)
        } else {
          expect(result.paddingLeft).toBe(59)
          expect(result.innerLeft).toBeGreaterThanOrEqual(58)
        }

        expect(result.footerBottom).toBeLessThanOrEqual(370)
        expect(result.sidebarOverflow).toBe(false)
        expect(result.pageOverflow).toBe(false)
      }

      await verifySidebar('expanded')

      await trigger.click()

      await verifySidebar('collapsed')

      await trigger.click()

      await verifySidebar('expanded')
    })

    test('Sidebar safe area - ' + language, async ({ page }) => {

      if (language === 'ar') {
        await page.locator('header span[lang="ar"]').click()
      }

      const nav = page.getByTestId('mobile-navigation')

      await expect(nav).toBeVisible()

      await nav.getByRole('button').click()

      const sidebar = page.locator(
        '[data-sidebar="sidebar"][data-mobile="true"]'
      )

      await expect(sidebar).toBeVisible()

      await simulateInsets(page, {
        top: 59,
        bottom: 34,
        left: 0,
        right: 0,
      })

      await expect(sidebar).toHaveCSS('padding-top', '59px')
      await expect(sidebar).toHaveCSS('padding-bottom', '34px')

      const header = sidebar.locator(
        '[data-slot="sidebar-header"]'
      )

      const footer = sidebar.locator(
        '[data-slot="sidebar-footer"]'
      )

      await expect(header).toBeVisible()
      await expect(footer).toBeVisible()

      await expect.poll(async () => {
        const headerBox = await header.boundingBox()
        const footerBox = await footer.boundingBox()

        if (!headerBox || !footerBox) return false

        return (
          headerBox.y >= 58 &&
          footerBox.y + footerBox.height <= 811
        )
      }).toBe(true)

      const overflow = await sidebar.evaluate(
        element => element.scrollWidth > element.clientWidth + 1
      )

      expect(overflow).toBe(false)

      await sidebar.locator('a[href="/dashboard"]').first().click()

      await expect(sidebar).toBeHidden()
    })

    for (const mode of ['portrait', 'landscape'] as const) {

      test(
        'Collection dialog ' + mode + ' - ' + language,
        async ({ page }) => {

          if (language === 'ar') {
            await page.locator('header span[lang="ar"]').click()
          }

          await page.getByTestId('mobile-navigation')
            .locator('a[href="/daily-records"]')
            .click()

          const dialog = page.getByRole('dialog')

          await expect(dialog).toBeVisible()

          const landscape = mode === 'landscape'

          const viewport = landscape
            ? { width: 844, height: 390 }
            : { width: 390, height: 844 }

          const insets = landscape
            ? { top: 0, bottom: 21, left: 59, right: 59 }
            : { top: 59, bottom: 34, left: 0, right: 0 }

          await page.setViewportSize(viewport)

          await expect(dialog).toBeVisible()

          await simulateInsets(page, insets)

          await expect.poll(async () => {
            const box = await dialog.boundingBox()

            if (!box) return false

            return (
              box.x >= insets.left - 1 &&
              box.y >= insets.top - 1 &&
              box.x + box.width <=
                viewport.width - insets.right + 1 &&
              box.y + box.height <=
                viewport.height - insets.bottom + 1
            )
          }).toBe(true)

          const overflow = await dialog.evaluate(
            element => element.scrollWidth > element.clientWidth + 1
          )

          expect(overflow).toBe(false)

          const closeButton = dialog.getByRole('button', {
            name: language === 'ar'
              ? '\u0625\u063a\u0644\u0627\u0642'
              : 'Close',
            exact: true,
          })

          await expect(closeButton).toBeVisible()
          await closeButton.click()

          await expect(dialog).toBeHidden()
        }
      )
    }
  }
})

test.describe('FINANCIAL-OFFLINE-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  for (const language of ['en', 'ar'] as const) {

    test(
      'Protect collection while offline - ' + language,
      async ({ page, context }) => {

        if (language === 'ar') {
          await page.locator('header span[lang="ar"]').click()
        }

        const requests: DailyRecordRequest[] = []

        page.on('request', request => {
          if (
            request.method() === 'POST' &&
            new URL(request.url()).pathname === '/api/daily-records'
          ) {
            requests.push(
              request.postDataJSON() as DailyRecordRequest
            )
          }
        })

        await page.getByTestId('mobile-navigation')
          .locator('a[href="/daily-records"]')
          .click()

        const dialog = page.getByRole('dialog')
        const amount = dialog.locator('#amount-paid')
        const vehicle = dialog.locator('#quick-vehicle')

        const save = dialog.locator(
          'button[type="submit"]:not([data-next])'
        )

        const next = dialog.locator(
          'button[data-next="true"]'
        )

        const warning = page.getByTestId(
          'daily-offline-warning'
        )

        await expect(dialog).toBeVisible()
        await expect(vehicle).toHaveValue('9901')

        await amount.fill('400')

        await expect(amount).toHaveValue('400')
        await expect(save).toBeEnabled()
        await expect(next).toBeEnabled()
        await expect(warning).toHaveCount(0)

        expect(requests).toHaveLength(0)

        try {
          await context.setOffline(true)

          await expect.poll(
            () => page.evaluate(() => navigator.onLine)
          ).toBe(false)

          await expect(warning).toBeVisible()
          await expect(save).toBeDisabled()
          await expect(next).toBeDisabled()

          await expect(amount).toHaveValue('400')
          await expect(vehicle).toHaveValue('9901')

          await dialog.locator('form').evaluate(element => {
            const form = element as HTMLFormElement
            form.requestSubmit()
          })

          await page.waitForTimeout(400)

          expect(requests).toHaveLength(0)

          await expect(dialog).toBeVisible()
          await expect(amount).toHaveValue('400')
          await expect(vehicle).toHaveValue('9901')

          console.log('Offline submission blocked.')
          console.log('Amount preserved: 400')
          console.log('Financial requests: 0')

          await context.setOffline(false)

          await expect.poll(
            () => page.evaluate(() => navigator.onLine)
          ).toBe(true)

          await expect(warning).toHaveCount(0)
          await expect(save).toBeEnabled()
          await expect(next).toBeEnabled()

          await expect(amount).toHaveValue('400')
          await expect(vehicle).toHaveValue('9901')

          await page.waitForTimeout(500)

          expect(requests).toHaveLength(0)

          console.log('No automatic submission after recovery.')

          await next.click()

          await expect(vehicle).toHaveValue('9902')

          expect(requests).toHaveLength(1)

          expect(requests[0]).toMatchObject({
            vehicleId: 9901,
            rentDue: 600,
            amountPaid: 400,
            recordDate: localDate(),
          })

          await expect(amount).toHaveValue('')

          console.log('Manual save completed once.')
          console.log('Financial requests: 1')

        } finally {
          await context.setOffline(false)
        }
      }
    )
  }
})

test.describe('RECOVERY-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  const scenarios = [
    'matched',
    'not-found',
    'conflict',
    'unavailable',
  ] as const

  for (const language of ['en', 'ar'] as const) {
    for (const scenario of scenarios) {

      test(
        'Interrupted collection - ' + scenario + ' - ' + language,
        async ({ page }) => {

          if (language === 'ar') {
            await page.locator('header span[lang="ar"]').click()
          }

          await page.getByTestId('mobile-navigation')
            .locator('a[href="/daily-records"]')
            .click()

          const dialog = page.getByRole('dialog')

          const amount = dialog.locator('#amount-paid')
          const vehicle = dialog.locator('#quick-vehicle')

          const save = dialog.locator(
            'button[type="submit"]:not([data-next])'
          )

          const next = dialog.locator(
            'button[data-next="true"]'
          )

          const panel = page.getByTestId(
            'daily-verification-panel'
          )

          const verify = page.getByTestId(
            'verify-daily-record'
          )

          const review = page.getByTestId(
            'review-daily-records'
          )

          await expect(dialog).toBeVisible()
          await expect(vehicle).toHaveValue('9901')

          await amount.fill('400')

          await expect(amount).toHaveValue('400')
          await expect(next).toBeEnabled()

          const writes: DailyRecordRequest[] = []
          const verificationUrls: string[] = []
          const unexpectedWrites: string[] = []

          await page.route(
            url => url.pathname === '/api/daily-records',
            async route => {

              const request = route.request()
              const method = request.method()

              if (method === 'POST') {
                writes.push(
                  request.postDataJSON() as DailyRecordRequest
                )

                await route.abort('connectionreset')
                return
              }

              if (method !== 'GET') {
                unexpectedWrites.push(method)
                await route.abort()
                return
              }

              const url = new URL(request.url())

              if (
                !url.searchParams.has('vehicleId') ||
                writes.length === 0
              ) {
                await route.fallback()
                return
              }

              verificationUrls.push(request.url())

              if (scenario === 'unavailable') {
                await route.fulfill({
                  status: 503,
                  json: {
                    message: 'Synthetic service unavailable',
                  },
                })
                return
              }

              if (scenario === 'not-found') {
                await route.fulfill({
                  status: 200,
                  json: [],
                })
                return
              }

              const submitted = writes[0]

              if (!submitted) {
                await route.abort()
                return
              }

              const paid = scenario === 'conflict'
                ? 500
                : submitted.amountPaid

              await route.fulfill({
                status: 200,
                json: [{
                  ...submitted,
                  dailyRecordId: 8801,
                  agreementId: 7701,
                  driverId: 6601,
                  vehicleName: 'Synthetic Vehicle',
                  driverName: 'Synthetic Driver',
                  agreementRate: 600,
                  amountPaid: paid,
                  rentShortfall: 600 - paid,
                  createdAt: new Date().toISOString(),
                }],
              })
            }
          )

          await next.click()

          await expect(panel).toBeVisible()

          await expect(panel).toHaveAttribute(
            'data-status',
            'uncertain'
          )

          expect(writes).toHaveLength(1)

          expect(writes[0]).toMatchObject({
            vehicleId: 9901,
            rentDue: 600,
            amountPaid: 400,
            recordDate: localDate(),
          })

          await expect(vehicle).toHaveValue('9901')
          await expect(amount).toHaveValue('400')

          await expect(amount).toBeDisabled()
          await expect(vehicle).toBeDisabled()
          await expect(save).toBeDisabled()
          await expect(next).toBeDisabled()

          await expect(verify).toBeVisible()
          await expect(verify).toBeEnabled()

          expect(verificationUrls).toHaveLength(0)

          console.log('Interrupted save detected.')
          console.log('Original payment preserved.')
          console.log('Duplicate submission blocked.')

          await dialog.locator('form').evaluate(element => {
            const form = element as HTMLFormElement
            form.requestSubmit()
          })

          await page.waitForTimeout(250)

          expect(writes).toHaveLength(1)

          await verify.click()

          await expect(panel).toHaveAttribute(
            'data-status',
            scenario,
            { timeout: 10000 }
          )

          expect(verificationUrls).toHaveLength(1)

          const verificationUrl = new URL(
            verificationUrls[0]!
          )

          expect(
            verificationUrl.searchParams.get('vehicleId')
          ).toBe('9901')

          expect(
            verificationUrl.searchParams.get('from')
          ).toBe(localDate())

          expect(
            verificationUrl.searchParams.get('to')
          ).toBe(localDate())

          expect(writes).toHaveLength(1)
          expect(unexpectedWrites).toHaveLength(0)

          await expect(review).toBeVisible()

          if (scenario === 'matched') {
            await expect(panel).toHaveAttribute(
              'role',
              'status'
            )

            await expect(verify).toHaveCount(0)
          } else {
            await expect(panel).toHaveAttribute(
              'role',
              'alert'
            )

            await expect(verify).toBeVisible()
            await expect(amount).toHaveValue('400')
            await expect(save).toBeDisabled()
            await expect(next).toBeDisabled()

            await verify.click()

            await expect.poll(
              () => verificationUrls.length
            ).toBe(2)

            await expect(panel).toHaveAttribute(
              'data-status',
              scenario
            )

            expect(writes).toHaveLength(1)
          }

          console.log('Scenario:', scenario)
          console.log('Financial POST requests:', writes.length)
          console.log('Verification GET requests:', verificationUrls.length)
          console.log('RECOVERY TEST PASSED')
        }
      )
    }
  }
})
