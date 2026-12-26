
import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import type {
  Expense,
  ExpenseRequest,
  ExpensePaymentRequest,
  ExpenseAllocationRequest,
} from '../../src/api/expenses'

// Match the business calendar even when CI itself runs in UTC.
test.use({ timezoneId: 'Africa/Cairo' })

function localDate() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: string) => parts.find(p => p.type === type)!.value
  return part('year') + '-' + part('month') + '-' + part('day')
}

const today = localDate()
const historicalDate = '2024-01-15'

const vehicles = [
  {
    vehicleId: 9901,
    brand: 'Synthetic',
    model: 'Vehicle A',
    vehicleYear: 2025,
    isArchived: false,
  },
  {
    vehicleId: 9902,
    brand: 'Synthetic',
    model: 'Vehicle B',
    vehicleYear: 2025,
    isArchived: false,
  },
  {
    vehicleId: 9903,
    brand: 'Synthetic',
    model: 'Archived Vehicle',
    vehicleYear: 2024,
    isArchived: true,
  },
]

const drivers = [
  {
    driverId: 9901,
    fullName: 'Synthetic Driver A',
    isArchived: false,
  },
  {
    driverId: 9902,
    fullName: 'Synthetic Driver B',
    isArchived: false,
  },
]

function buildExpense(
  id: number,
  request: ExpenseRequest
): Expense {
  const vehicle = vehicles.find(
    item => item.vehicleId === request.vehicleId
  )!

  return {
    expenseId: id,
    ...request,
    vehicleName: `${vehicle.brand} ${vehicle.model}`,
    totalPaid: 0,
    companyPaid: 0,
    driverPaid: 0,
    ownerPaid: 0,
    remainingAmount: request.totalAmount,
    totalAllocated: 0,
    unallocatedAmount: request.totalAmount,
    createdAt: new Date().toISOString(),
    payments: [],
    allocations: [],
  }
}

function recalculate(expense: Expense) {
  expense.totalPaid = expense.payments.reduce(
    (sum, payment) => sum + payment.amount,
    0
  )

  expense.companyPaid = expense.payments
    .filter(payment => payment.paidByParty === 'Company')
    .reduce((sum, payment) => sum + payment.amount, 0)

  expense.driverPaid = expense.payments
    .filter(payment => payment.paidByParty === 'Driver')
    .reduce((sum, payment) => sum + payment.amount, 0)

  expense.ownerPaid = expense.payments
    .filter(payment => payment.paidByParty === 'Owner')
    .reduce((sum, payment) => sum + payment.amount, 0)

  expense.totalAllocated = expense.allocations.reduce(
    (sum, allocation) => sum + allocation.amount,
    0
  )

  expense.remainingAmount =
    expense.totalAmount - expense.totalPaid

  expense.unallocatedAmount =
    expense.totalAmount - expense.totalAllocated
}

function expenseCard(page: Page, description: string) {
  return page.getByRole('button', {
    name: 'View Details',
    exact: true,
  }).locator('xpath=ancestor::div[@data-slot="card"][1]')
    .filter({ hasText: description })
}

function dialog(page: Page) {
  return page.getByRole('dialog')
}

async function openDetails(
  page: Page,
  description = 'Synthetic maintenance'
) {
  await expenseCard(page, description)
    .getByRole('button', {
      name: 'View Details',
      exact: true,
    }).click()

  await expect(dialog(page)).toBeVisible()
}

async function closeDetails(page: Page) {
  await dialog(page).getByRole('button', {
    name: 'Close',
    exact: true,
  }).last().click()

  await expect(dialog(page)).toHaveCount(0)
}

async function openPayment(page: Page) {
  await openDetails(page)

  await dialog(page).getByRole('button', {
    name: 'Add Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Record Payment',
      exact: true,
    })
  ).toBeVisible()
}

async function openAllocation(page: Page) {
  await openDetails(page)

  await dialog(page).getByRole('button', {
    name: 'Add Allocation',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Allocate Responsibility',
      exact: true,
    })
  ).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  const expenses: Expense[] = [
    buildExpense(9901, {
      vehicleId: 9901,
      expenseDate: today,
      expenseCategory: 'Maintenance',
      description: 'Synthetic maintenance',
      totalAmount: 3000,
      notes: null,
    }),

    buildExpense(9902, {
      vehicleId: 9902,
      expenseDate: today,
      expenseCategory: 'License Renewal',
      description: 'Synthetic license renewal',
      totalAmount: 2000,
      notes: null,
    }),

    buildExpense(9903, {
      vehicleId: 9901,
      expenseDate: historicalDate,
      expenseCategory: 'Maintenance',
      description: 'Synthetic historical expense',
      totalAmount: 500,
      notes: null,
    }),
  ]

  expenses[1].payments.push({
    expensePaymentId: 9901,
    expenseId: 9902,
    paymentDateTime: `${today}T00:00:00`,
    paidByParty: 'Company',
    paidByDriverId: null,
    paidByOwnerId: null,
    amount: 2000,
    paymentMethod: 'Cash',
    notes: null,
  })

  recalculate(expenses[1])

  let nextExpenseId = 9910
  let nextPaymentId = 9910
  let nextAllocationId = 9910

  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      const path = new URL(
        route.request().url()
      ).pathname

      const method = route.request().method()

      if (path === '/api/auth/login') {
        return route.fulfill({
          json: {
            token: 'mock-expenses-token',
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
          json: {
            message: 'Dashboard not under test',
          },
        })
      }

      if (
        path === '/api/vehicles' &&
        method === 'GET'
      ) {
        return route.fulfill({ json: vehicles })
      }

      if (
        path === '/api/drivers' &&
        method === 'GET'
      ) {
        return route.fulfill({ json: drivers })
      }

      if (
        path === '/api/expenses' &&
        method === 'GET'
      ) {
        return route.fulfill({ json: expenses })
      }

      if (
        path === '/api/expenses' &&
        method === 'POST'
      ) {
        const data =
          route.request().postDataJSON() as ExpenseRequest

        const expense = buildExpense(
          nextExpenseId++,
          data
        )

        expenses.push(expense)

        return route.fulfill({
          status: 201,
          json: expense,
        })
      }

      const match = path.match(
        /^\/api\/expenses\/(\d+)(?:\/(payments|allocations))?$/
      )

      if (match) {
        const expense = expenses.find(
          item => item.expenseId === Number(match[1])
        )

        if (!expense) {
          return route.fulfill({
            status: 404,
            json: { message: 'Expense not found' },
          })
        }

        if (method === 'PUT' && !match[2]) {
          const data =
            route.request().postDataJSON() as ExpenseRequest

          if (
            data.totalAmount < expense.totalPaid ||
            data.totalAmount < expense.totalAllocated
          ) {
            return route.fulfill({
              status: 409,
              json: {
                message: 'Invalid expense total',
              },
            })
          }

          Object.assign(expense, data)
          recalculate(expense)

          return route.fulfill({ json: expense })
        }

        if (
          method === 'POST' &&
          match[2] === 'payments'
        ) {
          const data =
            route.request().postDataJSON() as ExpensePaymentRequest

          if (
            data.amount <= 0 ||
            data.amount > expense.remainingAmount
          ) {
            return route.fulfill({
              status: 409,
              json: {
                message: 'Payment exceeds remaining amount',
              },
            })
          }

          expense.payments.push({
            expensePaymentId: nextPaymentId++,
            expenseId: expense.expenseId,
            ...data,
          })

          recalculate(expense)

          return route.fulfill({ json: expense })
        }

        if (
          method === 'POST' &&
          match[2] === 'allocations'
        ) {
          const data =
            route.request().postDataJSON() as ExpenseAllocationRequest

          if (
            data.amount <= 0 ||
            data.amount > expense.unallocatedAmount
          ) {
            return route.fulfill({
              status: 409,
              json: {
                message: 'Allocation exceeds unallocated amount',
              },
            })
          }

          expense.allocations.push({
            expenseAllocationId: nextAllocationId++,
            expenseId: expense.expenseId,
            ...data,
          })

          recalculate(expense)

          return route.fulfill({ json: expense })
        }
      }

      return route.fulfill({
        status: 404,
        json: {
          message: 'Unmocked endpoint blocked',
        },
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
    name: 'Expenses',
    exact: true,
  }).filter({ visible: true })

  const toggle = page.getByRole('button', {
    name: /^Toggle sidebar$/i,
  }).filter({ visible: true })

  await expect(toggle).toBeVisible()

  if (await navigationLink.count() === 0) {
    await toggle.click()
  }

  await expect(navigationLink.first()).toBeVisible()
  await navigationLink.first().click()

  await expect(page).toHaveURL(/\/expenses$/)

  await expect(
    page.getByText('2 expenses found', {
      exact: true,
    })
  ).toBeVisible()
})

test('EXP-01 loads expenses and summary', async ({ page }) => {
  await expect(
    page.locator('section').getByRole('heading', {
      name: 'Expenses',
      exact: true,
    })
  ).toBeVisible()

  await expect(
    page.getByText('Total Expenses', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    page.getByText('Outstanding', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic license renewal')
  ).toBeVisible()
})

test('EXP-02 searches expenses', async ({ page }) => {
  await page.getByLabel('Search expenses')
    .fill('license renewal')

  await expect(
    page.getByText('1 expenses found', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic license renewal')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toHaveCount(0)
})

test('EXP-03 filters by vehicle', async ({ page }) => {
  await page.locator('#expense-vehicle-filter')
    .selectOption('9901')

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic license renewal')
  ).toHaveCount(0)
})

test('EXP-04 filters by expense month', async ({ page }) => {
  await page.locator('#expense-month')
    .fill('2024-01')

  await expect(
    expenseCard(page, 'Synthetic historical expense')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toHaveCount(0)
})

test('EXP-05 filters by payment status', async ({ page }) => {
  await page.getByRole('tab', {
    name: 'Unpaid',
    exact: true,
  }).click()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic license renewal')
  ).toHaveCount(0)

  await page.getByRole('tab', {
    name: 'Paid',
    exact: true,
  }).click()

  await expect(
    expenseCard(page, 'Synthetic license renewal')
  ).toBeVisible()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toHaveCount(0)
})

test('EXP-06 creates expense', async ({ page }) => {
  await page.getByRole('button', {
    name: 'New Expense',
    exact: true,
  }).click()

  await expect(
    dialog(page).locator(
      '#expense-vehicle option[value="9903"]'
    )
  ).toHaveCount(0)

  await dialog(page).locator('#expense-vehicle')
    .selectOption('9901')

  await dialog(page).locator('#expense-category')
    .selectOption('Oil Change')

  await dialog(page).getByLabel('Total Amount (EGP)')
    .fill('1200')

  await dialog(page).getByLabel('Description')
    .fill('Synthetic new expense')

  const requestPromise = page.waitForRequest(
    request =>
      new URL(request.url()).pathname === '/api/expenses' &&
      request.method() === 'POST'
  )

  await dialog(page).getByRole('button', {
    name: 'Create Expense',
    exact: true,
  }).click()

  const request = await requestPromise

  expect(request.postDataJSON()).toMatchObject({
    vehicleId: 9901,
    totalAmount: 1200,
    expenseCategory: 'Oil Change',
  })

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Expense Details',
      exact: true,
    })
  ).toBeVisible()

  await closeDetails(page)

  await expect(
    expenseCard(page, 'Synthetic new expense')
  ).toBeVisible()
})

test('EXP-07 edits expense', async ({ page }) => {
  await expenseCard(page, 'Synthetic maintenance')
    .getByRole('button', {
      name: 'Edit',
      exact: true,
    }).click()

  await expect(
    dialog(page).locator('#expense-vehicle')
  ).toBeDisabled()

  await dialog(page).getByLabel('Total Amount (EGP)')
    .fill('3500')

  const requestPromise = page.waitForRequest(
    request =>
      new URL(request.url()).pathname === '/api/expenses/9901' &&
      request.method() === 'PUT'
  )

  await dialog(page).getByRole('button', {
    name: 'Save Changes',
    exact: true,
  }).click()

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    vehicleId: 9901,
    totalAmount: 3500,
  })

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Expense Details',
      exact: true,
    })
  ).toBeVisible()

  await closeDetails(page)

  await expect(
    page.getByText('Expense updated successfully.', {
      exact: true,
    })
  ).toBeVisible()
})

test('EXP-08 records partial payment', async ({ page }) => {
  await openPayment(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('1500')

  const requestPromise = page.waitForRequest(
    request =>
      new URL(request.url()).pathname ===
        '/api/expenses/9901/payments' &&
      request.method() === 'POST'
  )

  await dialog(page).getByRole('button', {
    name: 'Save Payment',
    exact: true,
  }).click()

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    paidByParty: 'Company',
    amount: 1500,
    paidByDriverId: null,
  })

  await expect(
    dialog(page).getByText('Partially Paid', {
      exact: true,
    })
  ).toBeVisible()

  await closeDetails(page)

  await page.getByRole('tab', {
    name: 'Partially Paid',
    exact: true,
  }).click()

  await expect(
    expenseCard(page, 'Synthetic maintenance')
  ).toBeVisible()
})

// The real repository's Cairo date validation is covered by backend tests.
for (const language of ['en', 'ar'] as const) {
  test('EXP-HOTFIX records today in ' + language, async ({ page }) => {
    if (language === 'ar') {
      await page.locator('header span[lang="ar"]').click()
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    }

    const detailsLabel = language === 'ar' ? 'عرض التفاصيل' : 'View Details'
    const addLabel = language === 'ar' ? 'إضافة دفعة' : 'Add Payment'
    const saveLabel = language === 'ar' ? 'حفظ الدفعة' : 'Save Payment'

    await page.getByRole('button', { name: detailsLabel, exact: true })
      .locator('xpath=ancestor::div[@data-slot="card"][1]')
      .filter({ hasText: 'Synthetic maintenance' })
      .getByRole('button', { name: detailsLabel, exact: true }).click()
    await dialog(page).getByRole('button', { name: addLabel, exact: true }).click()

    await expect(dialog(page).locator('#expense-payment-date')).toHaveValue(today)
    const requestPromise = page.waitForRequest(request =>
      new URL(request.url()).pathname === '/api/expenses/9901/payments' &&
      request.method() === 'POST'
    )

    await dialog(page).getByRole('button', { name: saveLabel, exact: true }).click()
    const payload = (await requestPromise).postDataJSON() as ExpensePaymentRequest
    expect(payload.paymentDateTime).toMatch(
      new RegExp('^' + today + 'T[0-9]{2}:[0-9]{2}:[0-9]{2}$')
    )
    expect(payload.amount).toBe(3000)
    await expect(dialog(page).getByText(
      language === 'ar' ? 'مدفوع' : 'Paid', { exact: true }
    )).toBeVisible()
  })
}

test('EXP-09 records driver payment', async ({ page }) => {
  await openPayment(page)

  await dialog(page).locator('#expense-party')
    .selectOption('Driver')

  await expect(
    dialog(page).getByRole('button', {
      name: 'Save Payment',
      exact: true,
    })
  ).toBeDisabled()

  await dialog(page).locator('#expense-driver')
    .selectOption('9901')

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('3000')

  const requestPromise = page.waitForRequest(
    request =>
      new URL(request.url()).pathname ===
        '/api/expenses/9901/payments' &&
      request.method() === 'POST'
  )

  await dialog(page).getByRole('button', {
    name: 'Save Payment',
    exact: true,
  }).click()

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    paidByParty: 'Driver',
    paidByDriverId: 9901,
    amount: 3000,
  })

  await expect(
    dialog(page).getByText('Synthetic Driver A', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    dialog(page).getByRole('button', {
      name: 'Add Payment',
      exact: true,
    })
  ).toBeDisabled()
})

test('EXP-10 prevents overpayment', async ({ page }) => {
  await openPayment(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('3001')

  await expect(
    dialog(page).getByRole('button', {
      name: 'Save Payment',
      exact: true,
    })
  ).toBeDisabled()

  await expect(
    dialog(page).getByText(
      'Payment exceeds the remaining expense amount.'
    )
  ).toBeVisible()
})

test('EXP-11 allocates financial responsibility', async ({ page }) => {
  await openAllocation(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('2000')

  await dialog(page).getByRole('button', {
    name: 'Save Allocation',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Expense Details',
      exact: true,
    })
  ).toBeVisible()

  await dialog(page).getByRole('button', {
    name: 'Add Allocation',
    exact: true,
  }).click()

  await dialog(page).locator('#expense-party')
    .selectOption('Driver')

  await dialog(page).locator('#expense-driver')
    .selectOption('9901')

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('1000')

  const requestPromise = page.waitForRequest(
    request =>
      new URL(request.url()).pathname ===
        '/api/expenses/9901/allocations' &&
      request.method() === 'POST'
  )

  await dialog(page).getByRole('button', {
    name: 'Save Allocation',
    exact: true,
  }).click()

  expect(
    (await requestPromise).postDataJSON()
  ).toMatchObject({
    responsibleParty: 'Driver',
    responsibleDriverId: 9901,
    amount: 1000,
  })

  await expect(
    dialog(page).getByRole('button', {
      name: 'Add Allocation',
      exact: true,
    })
  ).toBeDisabled()

  await expect(
    dialog(page).getByRole('button', {
      name: 'Add Payment',
      exact: true,
    })
  ).toBeEnabled()
})

test('EXP-12 prevents overallocation', async ({ page }) => {
  await openAllocation(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('3001')

  await expect(
    dialog(page).getByRole('button', {
      name: 'Save Allocation',
      exact: true,
    })
  ).toBeDisabled()

  await expect(
    dialog(page).getByText(
      'Allocation exceeds the remaining unallocated amount.'
    )
  ).toBeVisible()
})

test('EXP-13 protects expense total', async ({ page }) => {
  await expenseCard(page, 'Synthetic license renewal')
    .getByRole('button', {
      name: 'Edit',
      exact: true,
    }).click()

  await dialog(page).getByLabel('Total Amount (EGP)')
    .fill('1999')

  await expect(
    dialog(page).getByRole('button', {
      name: 'Save Changes',
      exact: true,
    })
  ).toBeDisabled()

  await expect(
    dialog(page).getByText(
      'Total amount cannot be less than existing payments or allocations.'
    )
  ).toBeVisible()
})

test('EXP-14 handles API failure and recovery', async ({ page }) => {
  const failureMatcher = (url: URL) =>
    url.pathname === '/api/expenses'

  await page.route(failureMatcher, async route => {
    return route.fulfill({
      status: 503,
      json: {
        message: 'Synthetic expense service unavailable',
      },
    })
  })

  await page.getByRole('button', {
    name: 'Refresh',
    exact: true,
  }).click()

  await expect(
    page.getByText(
      'Synthetic expense service unavailable',
      { exact: true }
    )
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'New Expense',
      exact: true,
    })
  ).toBeDisabled()

  await page.unroute(failureMatcher)

  await page.getByRole('button', {
    name: 'Refresh',
    exact: true,
  }).click()

  await expect(
    page.getByText('2 expenses found', {
      exact: true,
    })
  ).toBeVisible()
})

test('EXP-15 maintains responsive layout', async ({ page }) => {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))

  expect(dimensions.content)
    .toBeLessThanOrEqual(dimensions.viewport + 2)

  await openDetails(page)

  const bounds = await dialog(page).boundingBox()

  expect(bounds).not.toBeNull()

  if (bounds) {
    expect(bounds.x).toBeGreaterThanOrEqual(-2)

    expect(bounds.x + bounds.width)
      .toBeLessThanOrEqual(dimensions.viewport + 2)
  }
})

test.describe('EXP-OFFLINE-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  for (const operation of [
    'create',
    'payment',
    'allocation',
  ] as const) {

    test(
      'Protect expense ' + operation + ' while offline',
      async ({ page, context }) => {

        const writes: string[] = []

        page.on('request', request => {
          const path = new URL(request.url()).pathname

          if (
            path.startsWith('/api/expenses') &&
            ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
              request.method()
            )
          ) {
            writes.push(request.method() + ' ' + path)
          }
        })

        if (operation === 'create') {
          await page.getByRole('button', {
            name: 'New Expense',
            exact: true,
          }).click()

          await dialog(page).locator('#expense-vehicle')
            .selectOption('9901')

          await dialog(page).locator('#expense-category')
            .selectOption('Oil Change')

          await dialog(page).getByLabel('Description')
            .fill('Synthetic offline expense')
        } else if (operation === 'payment') {
          await openPayment(page)
        } else {
          await openAllocation(page)
        }

        const amount = operation === 'create'
          ? dialog(page).getByLabel('Total Amount (EGP)')
          : dialog(page).locator('#expense-transaction-amount')

        const value = operation === 'create'
          ? '1200'
          : operation === 'payment'
            ? '1500'
            : '100'

        await amount.fill(value)

        const submit = dialog(page).locator(
          'button[type="submit"]'
        )

        const warning = page.getByTestId(
          'expense-offline-warning'
        )

        await expect(amount).toHaveValue(value)
        await expect(submit).toBeEnabled()
        await expect(warning).toHaveCount(0)

        expect(writes).toHaveLength(0)

        try {
          await context.setOffline(true)

          await expect(warning).toBeVisible()
          await expect(submit).toBeDisabled()
          await expect(amount).toHaveValue(value)

          await dialog(page).locator('form').evaluate(element => {
            const form = element as HTMLFormElement
            form.requestSubmit()
          })

          await page.waitForTimeout(300)

          expect(writes).toHaveLength(0)

          await expect(dialog(page)).toBeVisible()
          await expect(amount).toHaveValue(value)

          await context.setOffline(false)

          await expect(warning).toHaveCount(0)
          await expect(submit).toBeEnabled()
          await expect(amount).toHaveValue(value)

          await page.waitForTimeout(300)

          expect(writes).toHaveLength(0)

          console.log('Operation:', operation)
          console.log('Amount preserved:', value)
          console.log('Offline writes: 0')
          console.log('Automatic recovery writes: 0')

        } finally {
          await context.setOffline(false)
        }
      }
    )
  }
})

test('EXP-RECOVERY-87 - create', async ({ page, context }) => {
  await page.getByRole('button', {
    name: 'New Expense',
    exact: true,
  }).click()

  await expect(
    dialog(page).locator(
      '#expense-vehicle option[value="9903"]'
    )
  ).toHaveCount(0)

  await dialog(page).locator('#expense-vehicle')
    .selectOption('9901')

  await dialog(page).locator('#expense-category')
    .selectOption('Oil Change')

  await dialog(page).getByLabel('Total Amount (EGP)')
    .fill('1200')

  await dialog(page).getByLabel('Description')
    .fill('Synthetic new expense')

  const requests: unknown[] = []
  const endpoint = new RegExp("^/api/expenses$")

  await page.route(
    url => endpoint.test(url.pathname),
    async route => {
      if (route.request().method() !== 'POST') {
        await route.fallback()
        return
      }

      requests.push(route.request().postDataJSON())

      if (requests.length === 1) {
        await route.abort('failed')
      } else {
        await route.fallback()
      }
    }
  )

  await dialog(page).getByRole('button', {
    name: 'Create Expense',
    exact: true,
  }).click()

  const panel = page.getByTestId('expense-recovery-panel')
  const retry = page.getByTestId('retry-expense-operation')

  await expect(panel).toBeVisible()
  expect(requests).toHaveLength(1)

  const stored = await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )

  expect(stored).not.toBeNull()
  expect(JSON.parse(stored!).request).toEqual(requests[0])
  expect(requests[0]).toMatchObject({
    requestId: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    ),
  })


  await page.reload()

  const password = page.locator('#password')

  await expect(
    password.or(panel).first()
  ).toBeVisible()

  if (await password.isVisible()) {
    await password.fill('SyntheticTestPassword')
    await page.locator('button[type="submit"]').click()

    await page.locator('a[href="/expenses"]')
      .filter({ visible: true }).first().click()
  }

  await expect(panel).toBeVisible()

  expect(await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )).toBe(stored)

  expect(requests).toHaveLength(1)

  await context.setOffline(true)
  await expect(retry).toBeDisabled()
  expect(requests).toHaveLength(1)

  await context.setOffline(false)
  await expect(retry).toBeEnabled()
  expect(requests).toHaveLength(1)

  await retry.click()

  await expect(panel).toHaveCount(0)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toEqual(requests[0])

  expect(await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )).toBeNull()
})

test('EXP-RECOVERY-87 - update', async ({ page, context }) => {
  await expenseCard(page, 'Synthetic maintenance')
    .getByRole('button', {
      name: 'Edit',
      exact: true,
    }).click()

  await expect(
    dialog(page).locator('#expense-vehicle')
  ).toBeDisabled()

  await dialog(page).getByLabel('Total Amount (EGP)')
    .fill('3500')

  const requests: unknown[] = []
  const endpoint = new RegExp("^/api/expenses/\\d+$")

  await page.route(
    url => endpoint.test(url.pathname),
    async route => {
      if (route.request().method() !== 'PUT') {
        await route.fallback()
        return
      }

      requests.push(route.request().postDataJSON())

      if (requests.length === 1) {
        await route.abort('failed')
      } else {
        await route.fallback()
      }
    }
  )

  await dialog(page).getByRole('button', {
    name: 'Save Changes',
    exact: true,
  }).click()

  const panel = page.getByTestId('expense-recovery-panel')
  const retry = page.getByTestId('retry-expense-operation')

  await expect(panel).toBeVisible()
  expect(requests).toHaveLength(1)

  const stored = await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )

  expect(stored).not.toBeNull()
  expect(JSON.parse(stored!).request).toEqual(requests[0])
  expect(requests[0]).toMatchObject({
    requestId: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    ),
  })

  await context.setOffline(true)
  await expect(retry).toBeDisabled()
  expect(requests).toHaveLength(1)

  await context.setOffline(false)
  await expect(retry).toBeEnabled()
  expect(requests).toHaveLength(1)

  await retry.click()

  await expect(panel).toHaveCount(0)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toEqual(requests[0])

  expect(await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )).toBeNull()
})

test('EXP-RECOVERY-87 - payment', async ({ page, context }) => {
  await openPayment(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('1500')

  const requests: unknown[] = []
  const endpoint = new RegExp("^/api/expenses/\\d+/payments$")

  await page.route(
    url => endpoint.test(url.pathname),
    async route => {
      if (route.request().method() !== 'POST') {
        await route.fallback()
        return
      }

      requests.push(route.request().postDataJSON())

      if (requests.length === 1) {
        await route.abort('failed')
      } else {
        await route.fallback()
      }
    }
  )

  await dialog(page).getByRole('button', {
    name: 'Save Payment',
    exact: true,
  }).click()

  const panel = page.getByTestId('expense-recovery-panel')
  const retry = page.getByTestId('retry-expense-operation')

  await expect(panel).toBeVisible()
  expect(requests).toHaveLength(1)

  const stored = await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )

  expect(stored).not.toBeNull()
  expect(JSON.parse(stored!).request).toEqual(requests[0])
  expect(requests[0]).toMatchObject({
    requestId: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    ),
  })

  await context.setOffline(true)
  await expect(retry).toBeDisabled()
  expect(requests).toHaveLength(1)

  await context.setOffline(false)
  await expect(retry).toBeEnabled()
  expect(requests).toHaveLength(1)

  await retry.click()

  await expect(panel).toHaveCount(0)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toEqual(requests[0])

  expect(await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )).toBeNull()
})

test('EXP-RECOVERY-87 - allocation', async ({ page, context }) => {
  await openAllocation(page)

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('2000')

  await dialog(page).getByRole('button', {
    name: 'Save Allocation',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Expense Details',
      exact: true,
    })
  ).toBeVisible()

  await dialog(page).getByRole('button', {
    name: 'Add Allocation',
    exact: true,
  }).click()

  await dialog(page).locator('#expense-party')
    .selectOption('Driver')

  await dialog(page).locator('#expense-driver')
    .selectOption('9901')

  await dialog(page).locator(
    '#expense-transaction-amount'
  ).fill('1000')

  const requests: unknown[] = []
  const endpoint = new RegExp("^/api/expenses/\\d+/allocations$")

  await page.route(
    url => endpoint.test(url.pathname),
    async route => {
      if (route.request().method() !== 'POST') {
        await route.fallback()
        return
      }

      requests.push(route.request().postDataJSON())

      if (requests.length === 1) {
        await route.abort('failed')
      } else {
        await route.fallback()
      }
    }
  )

  await dialog(page).getByRole('button', {
    name: 'Save Allocation',
    exact: true,
  }).click()

  const panel = page.getByTestId('expense-recovery-panel')
  const retry = page.getByTestId('retry-expense-operation')

  await expect(panel).toBeVisible()
  expect(requests).toHaveLength(1)

  const stored = await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )

  expect(stored).not.toBeNull()
  expect(JSON.parse(stored!).request).toEqual(requests[0])
  expect(requests[0]).toMatchObject({
    requestId: expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    ),
  })

  await context.setOffline(true)
  await expect(retry).toBeDisabled()
  expect(requests).toHaveLength(1)

  await context.setOffline(false)
  await expect(retry).toBeEnabled()
  expect(requests).toHaveLength(1)

  await retry.click()

  await expect(panel).toHaveCount(0)
  expect(requests).toHaveLength(2)
  expect(requests[1]).toEqual(requests[0])

  expect(await page.evaluate(() =>
    sessionStorage.getItem('carrr.expenses.pending.v1')
  )).toBeNull()
})
