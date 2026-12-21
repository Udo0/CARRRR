
import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import type {
  DriverDebt,
  DebtTransaction,
  CreateDebtTransactionRequest,
  CreateDebtSettlementRequest,
} from '../../src/api/debts'

type FinancialRequest =
  | CreateDebtTransactionRequest
  | CreateDebtSettlementRequest

const DRIVER_A = 'Synthetic Driver A'
const DRIVER_B = 'Synthetic Driver B'
const DRIVER_C = 'Synthetic Driver C'
const DRIVER_D = 'Synthetic Driver D'

const PENDING_KEY = 'carrr.pending-debt-operation.v1'

function localDate() {
  const now = new Date()

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function makeDriver(
  driverId: number,
  fullName: string,
  balance: number
): DriverDebt {
  return {
    driverId,
    fullName,
    balance,
    status: balance > 0
      ? 'DriverOwesCompany'
      : balance < 0
        ? 'CompanyOwesDriver'
        : 'Settled',
    alertLevel: balance > 1000
      ? 'Red'
      : balance > 0
        ? 'Yellow'
        : 'None',
  }
}

function initialDrivers() {
  return [
    makeDriver(9901, DRIVER_A, 1500),
    makeDriver(9902, DRIVER_B, 1000),
    makeDriver(9903, DRIVER_C, -600),
    makeDriver(9904, DRIVER_D, 0),
  ]
}

function money(value: number) {
  return new Intl.NumberFormat('en-EG', {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 2,
  }).format(value)
}

function driverCard(page: Page, name: string) {
  return page.getByRole('button', {
    name: 'View History',
    exact: true,
  }).locator(
    'xpath=ancestor::div[@data-slot="card"][1]'
  ).filter({ hasText: name })
}

function summaryCard(page: Page, label: string) {
  return page.locator('[data-slot="card"]').filter({
    has: page.getByText(label, { exact: true }),
  })
}

function dialog(page: Page) {
  return page.getByRole('dialog')
}

function section(page: Page) {
  return page.locator('section').filter({
    has: page.getByRole('heading', {
      name: 'Driver Debts',
      exact: true,
    }),
  })
}

async function expectBalance(
  page: Page,
  name: string,
  balance: number
) {
  const card = driverCard(page, name)

  await expect(card).toBeVisible()

  await expect(
    card.getByText(money(Math.abs(balance)), {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    card.getByText(
      balance > 0
        ? 'Driver owes company'
        : balance < 0
          ? 'Company owes driver'
          : 'Settled',
      { exact: true }
    )
  ).toBeVisible()
}

async function openAdjustment(
  page: Page,
  name = DRIVER_A
) {
  await driverCard(page, name)
    .getByRole('button', {
      name: 'Adjustment',
      exact: true,
    }).click()

  await expect(dialog(page)).toBeVisible()
}

async function openSettlement(
  page: Page,
  name = DRIVER_A,
  refund = false
) {
  await driverCard(page, name)
    .getByRole('button', {
      name: refund ? 'Issue Refund' : 'Collect Payment',
      exact: true,
    }).click()

  await expect(dialog(page)).toBeVisible()
}

async function loginAndNavigate(page: Page) {
  await page.goto('/login')

  await page.locator('input[type="password"]')
    .fill('mock-password')

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await expect(page).toHaveURL(/\/dashboard$/)

  const navigationLink = page.getByRole('link', {
    name: 'Driver Debts',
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

  await expect(page).toHaveURL(/\/debts$/)

  await expect(
    page.locator('section').getByRole('heading', {
      name: 'Driver Debts',
      exact: true,
    })
  ).toBeVisible()
}

async function setupMockApi(page: Page) {
  const drivers = initialDrivers()

  const transactions: DebtTransaction[] = [
    {
      transactionId: 9901,
      driverId: 9901,
      transactionDate: localDate(),
      transactionType: 'DriverOwesCompany',
      amount: 1500,
      reason: 'Synthetic automatic rent shortfall',
      notes: null,
      sourceType: 'DailyRentShortfall',
      sourceDailyRecordId: 9901,
      createdAt: new Date().toISOString(),
      requestId: null,
      operationType: null,
      paymentMethod: null,
    },
  ]

  const requests: FinancialRequest[] = []

  const state = {
    failNextGet: false,
    failNextPost: false,
    nextConflictCode: null as string | null,
    loseNextResponse: false,
    postDelay: 0,
    nextTransactionId: 10000,
  }

  await page.route(
    url => url.pathname.startsWith('/api/'),
    async route => {
      const request = route.request()
      const method = request.method()
      const path = new URL(request.url()).pathname

      const respond = (
        status: number,
        json: unknown
      ) => route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(json),
      })

      if (
        path === '/api/auth/login' &&
        method === 'POST'
      ) {
        return respond(200, {
          token: 'mock-debt-token',
          tokenType: 'Bearer',
          expiresAt: new Date(
            Date.now() + 3600000
          ).toISOString(),
          role: 'Owner',
        })
      }

      if (
        path === '/api/debts' &&
        method === 'GET'
      ) {

        if (state.failNextGet) {
  return respond(503, {
    message: 'Synthetic debt service unavailable',
  })
}

        return respond(
          200,
          [...drivers].sort(
            (a, b) => b.balance - a.balance
          )
        )
      }

      const historyMatch = path.match(
        /^\/api\/debts\/(\d+)\/transactions$/
      )

      if (historyMatch && method === 'GET') {
        const driverId = Number(historyMatch[1])

        return respond(
          200,
          transactions.filter(
            item => item.driverId === driverId
          ).sort(
            (a, b) =>
              b.transactionDate.localeCompare(
                a.transactionDate
              ) ||
              b.transactionId - a.transactionId
          )
        )
      }

      const driverMatch = path.match(
        /^\/api\/debts\/(\d+)$/
      )

      if (driverMatch && method === 'GET') {
        const driver = drivers.find(
          item => item.driverId === Number(driverMatch[1])
        )

        return driver
          ? respond(200, driver)
          : respond(404, {
              message: 'Driver not found',
            })
      }

      if (
        method === 'POST' &&
        (
          path === '/api/debts/transactions' ||
          path === '/api/debts/settlements'
        )
      ) {
        const body =
          request.postDataJSON() as FinancialRequest

        requests.push(body)

        if (state.postDelay > 0) {
          await new Promise(resolve =>
            setTimeout(resolve, state.postDelay)
          )
        }

        if (state.nextConflictCode !== null) {
          const code = state.nextConflictCode
          state.nextConflictCode = null

          return respond(409, {
            code,
            message: 'Synthetic financial conflict',
          })
        }

        if (state.failNextPost) {
          state.failNextPost = false

          return respond(409, {
            code: 'DEBT_TRANSACTION_CONFLICT',
            message: 'Synthetic concurrent conflict',
          })
        }

        const driver = drivers.find(
          item => item.driverId === body.driverId
        )

        if (!driver) {
          return respond(404, {
            message: 'Driver not found',
          })
        }

        const existing = transactions.find(
          item => item.requestId === body.requestId
        )

        const settlement = 'settlementType' in body

        if (existing) {
          return settlement
            ? respond(200, {
                transaction: existing,
                currentBalance: driver.balance,
                isReplay: true,
              })
            : respond(201, existing)
        }

        if (
          !body.requestId ||
          !Number.isFinite(body.amount) ||
          body.amount <= 0
        ) {
          return respond(400, {
            message: 'Invalid financial request',
          })
        }

        if (settlement) {
          const invalidDirection =
            body.settlementType === 'DriverSettlement'
              ? driver.balance <= 0
              : driver.balance >= 0

          if (
            invalidDirection ||
            body.amount > Math.abs(driver.balance)
          ) {
            return respond(409, {
              message: 'Settlement exceeds outstanding balance',
            })
          }
        }

        const transactionType = settlement
          ? body.settlementType === 'DriverSettlement'
            ? 'CompanyOwesDriver'
            : 'DriverOwesCompany'
          : body.transactionType

        const transaction: DebtTransaction = {
          transactionId: state.nextTransactionId++,
          driverId: body.driverId,
          transactionDate: body.transactionDate,
          transactionType,
          amount: body.amount,
          reason: settlement
            ? body.settlementType === 'DriverSettlement'
              ? 'Driver debt settlement'
              : 'Company liability settlement'
            : body.reason,
          notes: body.notes,
          sourceType: null,
          sourceDailyRecordId: null,
          createdAt: new Date().toISOString(),
          requestId: body.requestId,
          operationType: settlement
            ? body.settlementType
            : 'ManualAdjustment',
          paymentMethod: settlement
            ? body.paymentMethod
            : null,
        }

        transactions.push(transaction)

        const delta =
          transactionType === 'DriverOwesCompany'
            ? body.amount
            : -body.amount

        Object.assign(
          driver,
          makeDriver(
            driver.driverId,
            driver.fullName,
            Math.round(
              (driver.balance + delta) * 100
            ) / 100
          )
        )

        // Simulate a committed transaction whose
        // response never reaches the client.
        if (state.loseNextResponse) {
          state.loseNextResponse = false
          return route.abort('failed')
        }

        return settlement
          ? respond(201, {
              transaction,
              currentBalance: driver.balance,
              isReplay: false,
            })
          : respond(201, transaction)
      }

      return respond(503, {
        message: 'Synthetic endpoint unavailable',
      })
    }
  )

  return {
    drivers,
    transactions,
    requests,
    state,
  }
}

test('DBT-01 loads balances and financial summary', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await expectBalance(page, DRIVER_A, 1500)
  await expectBalance(page, DRIVER_B, 1000)
  await expectBalance(page, DRIVER_C, -600)
  await expectBalance(page, DRIVER_D, 0)

  await expect(
    summaryCard(page, 'Total Receivables')
  ).toContainText(money(2500))

  await expect(
    summaryCard(page, 'Company Liabilities')
  ).toContainText(money(600))

  await expect(
    summaryCard(page, 'Net Balance')
  ).toContainText(money(1900))

  await expect(
    summaryCard(page, 'Drivers in Debt')
  ).toContainText('2')
})

test('DBT-02 searches drivers', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await expectBalance(page, DRIVER_A, 1500)

  await page.getByRole('textbox', {
    name: 'Search drivers',
  }).fill(DRIVER_B)

  await expect(driverCard(page, DRIVER_B)).toBeVisible()
  await expect(driverCard(page, DRIVER_A)).toHaveCount(0)
  await expect(driverCard(page, DRIVER_C)).toHaveCount(0)
  await expect(driverCard(page, DRIVER_D)).toHaveCount(0)

  await page.getByRole('textbox', {
    name: 'Search drivers',
  }).fill('No synthetic match')

  await expect(
    page.getByText('No matching driver balances.')
  ).toBeVisible()
})

test('DBT-03 filters debt statuses', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await expectBalance(page, DRIVER_A, 1500)

  const filter = page.getByLabel('Filter balances')

  await filter.selectOption('debt')

  await expect(driverCard(page, DRIVER_A)).toBeVisible()
  await expect(driverCard(page, DRIVER_B)).toBeVisible()
  await expect(driverCard(page, DRIVER_C)).toHaveCount(0)

  await filter.selectOption('liability')

  await expect(driverCard(page, DRIVER_C)).toBeVisible()
  await expect(driverCard(page, DRIVER_A)).toHaveCount(0)

  await filter.selectOption('settled')

  await expect(driverCard(page, DRIVER_D)).toBeVisible()
  await expect(driverCard(page, DRIVER_C)).toHaveCount(0)

  await filter.selectOption('all')

  await expect(
    page.getByRole('button', {
      name: 'View History',
      exact: true,
    })
  ).toHaveCount(4)
})

test('DBT-04 applies debt threshold colors', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await expect(
    driverCard(page, DRIVER_A).getByText(
      'Driver owes company',
      { exact: true }
    )
  ).toHaveClass(/text-red-600/)

  await expect(
    driverCard(page, DRIVER_B).getByText(
      'Driver owes company',
      { exact: true }
    )
  ).toHaveClass(/text-amber-600/)

  await expect(
    driverCard(page, DRIVER_C).getByText(
      'Company owes driver',
      { exact: true }
    )
  ).toHaveClass(/text-blue-600/)

  await expect(
    driverCard(page, DRIVER_D).getByText(
      'Settled',
      { exact: true }
    )
  ).toHaveClass(/text-green-600/)
})

test('DBT-05 creates manual debt adjustment', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openAdjustment(page, DRIVER_D)

  await dialog(page).getByLabel('Amount (EGP)').fill('800')
  await dialog(page).getByLabel('Reason')
    .fill('Synthetic manual debt')

  await dialog(page).getByRole('button', {
    name: 'Save Adjustment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_D, 800)

  expect(mock.requests).toHaveLength(1)

  expect(mock.requests[0]).toMatchObject({
    driverId: 9904,
    amount: 800,
    transactionType: 'DriverOwesCompany',
    reason: 'Synthetic manual debt',
  })

  expect(mock.requests[0].requestId).toBeTruthy()
})

test('DBT-06 credits driver balance', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openAdjustment(page)

  await dialog(page).getByLabel('Adjustment Type')
    .selectOption('CompanyOwesDriver')

  await dialog(page).getByLabel('Amount (EGP)').fill('600')

  await dialog(page).getByLabel('Reason')
    .fill('Synthetic credit adjustment')

  await dialog(page).getByRole('button', {
    name: 'Save Adjustment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 900)

  expect(mock.requests[0]).toMatchObject({
    transactionType: 'CompanyOwesDriver',
    amount: 600,
  })
})

test('DBT-07 records partial driver payment', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('500')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 1000)

  expect(mock.requests[0]).toMatchObject({
    driverId: 9901,
    settlementType: 'DriverSettlement',
    amount: 500,
    paymentMethod: 'Cash',
  })

  await expect(
    summaryCard(page, 'Total Receivables')
  ).toContainText(money(2000))
})

test('DBT-08 records full driver settlement', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page)

  await dialog(page).getByRole('button', {
    name: 'Use Full Balance',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toHaveValue('1500')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 0)

  await expect(
    driverCard(page, DRIVER_A).getByRole('button', {
      name: 'Collect Payment',
      exact: true,
    })
  ).toHaveCount(0)

  expect(mock.requests[0]).toMatchObject({
    amount: 1500,
    settlementType: 'DriverSettlement',
  })
})

test('DBT-09 prevents overpayment', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page)

  const amount = dialog(page).getByLabel('Amount (EGP)')

  await amount.fill('1501')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(dialog(page)).toBeVisible()

  expect(
    await amount.evaluate(
      element => (element as HTMLInputElement)
        .validity.rangeOverflow
    )
  ).toBe(true)

  expect(mock.requests).toHaveLength(0)
  expect(mock.drivers[0].balance).toBe(1500)
})

test('DBT-10 records partial company refund', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page, DRIVER_C, true)

  await dialog(page).getByLabel('Amount (EGP)').fill('250')

  await dialog(page).getByLabel('Payment Method')
    .selectOption('Wallet')

  await dialog(page).getByRole('button', {
    name: 'Confirm Refund',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_C, -350)

  expect(mock.requests[0]).toMatchObject({
    driverId: 9903,
    settlementType: 'CompanySettlement',
    amount: 250,
    paymentMethod: 'Wallet',
  })
})

test('DBT-11 records full company refund', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page, DRIVER_C, true)

  await dialog(page).getByRole('button', {
    name: 'Use Full Balance',
    exact: true,
  }).click()

  await dialog(page).getByLabel('Payment Method')
    .selectOption('InstaPay')

  await dialog(page).getByRole('button', {
    name: 'Confirm Refund',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_C, 0)

  await expect(
    driverCard(page, DRIVER_C).getByRole('button', {
      name: 'Issue Refund',
      exact: true,
    })
  ).toHaveCount(0)

  expect(mock.requests[0]).toMatchObject({
    settlementType: 'CompanySettlement',
    amount: 600,
    paymentMethod: 'InstaPay',
  })

  await expect(
    summaryCard(page, 'Company Liabilities')
  ).toContainText(money(0))
})

test('DBT-12 preserves selected payment methods', async ({ page }) => {
  const mock = await setupMockApi(page)
  await loginAndNavigate(page)

  const methods = ['Cash', 'InstaPay', 'Wallet']

  for (const method of methods) {
    await openSettlement(page)

    await dialog(page).getByLabel('Amount (EGP)')
      .fill('100')

    await dialog(page).getByLabel('Payment Method')
      .selectOption(method)

    await dialog(page).getByRole('button', {
      name: 'Confirm Payment',
      exact: true,
    }).click()

    await expect(dialog(page)).toHaveCount(0)
  }

  await expectBalance(page, DRIVER_A, 1200)

  expect(mock.requests).toHaveLength(3)

  expect(
    mock.requests.map(request =>
      'paymentMethod' in request
        ? request.paymentMethod
        : null
    )
  ).toEqual(methods)

  expect(
    new Set(
      mock.requests.map(request => request.requestId)
    ).size
  ).toBe(3)
})

test('DBT-13 displays permanent transaction history', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('100')

  await dialog(page).getByLabel('Payment Method')
    .selectOption('InstaPay')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 1400)

  await driverCard(page, DRIVER_A)
    .getByRole('button', {
      name: 'View History',
      exact: true,
    }).click()

  await expect(
    dialog(page).getByRole('heading', {
      name: 'Transaction History',
      exact: true,
    })
  ).toBeVisible()

  await expect(
    dialog(page).getByText('Automatic rent adjustment', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    dialog(page).getByText('Driver payment', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    dialog(page).getByText('InstaPay', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    dialog(page).getByText('Daily record #9901')
  ).toBeVisible()

  await expect(
    dialog(page).getByRole('button', {
      name: /edit|delete/i,
    })
  ).toHaveCount(0)
})

test('DBT-14 recovers from debt API failure', async ({ page }) => {
  const mock = await setupMockApi(page)

  mock.state.failNextGet = true

  await loginAndNavigate(page)

  await expect(
    page.getByText('Synthetic debt service unavailable')
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Add Adjustment',
      exact: true,
    })
  ).toBeDisabled()

  // Restore the mock service before retrying.
  mock.state.failNextGet = false

  await page.getByRole('button', {
    name: 'Retry',
    exact: true,
  }).click()

  await expectBalance(page, DRIVER_A, 1500)

  await expect(
    page.getByRole('button', {
      name: 'Add Adjustment',
      exact: true,
    })
  ).toBeEnabled()
})

test('DBT-15 blocks duplicate submissions', async ({ page }) => {
  const mock = await setupMockApi(page)
  mock.state.postDelay = 800

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('100')

  const submit = dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  })

  // Dispatch two immediate clicks to simulate
  // repeated submission before the response.
  await submit.evaluate(element => {
    const button = element as HTMLButtonElement
    button.click()
    button.click()
  })

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 1400)

  expect(mock.requests).toHaveLength(1)
})

test('DBT-16 retries with original request ID', async ({ page }) => {
  const mock = await setupMockApi(page)
  mock.state.failNextPost = true

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('300')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByText(
      /Synthetic concurrent conflict/
    )
  ).toBeVisible()

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toBeDisabled()

  expect(mock.requests).toHaveLength(1)

  const original = mock.requests[0]

  await dialog(page).getByRole('button', {
    name: 'Retry Saved Operation',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 1200)

  expect(mock.requests).toHaveLength(2)
  expect(mock.requests[1]).toEqual(original)

  expect(
    mock.transactions.filter(
      transaction =>
        transaction.requestId === original.requestId
    )
  ).toHaveLength(1)

  expect(
    await page.evaluate(
      key => sessionStorage.getItem(key),
      PENDING_KEY
    )
  ).toBeNull()
})

test('DBT-17 recovers pending operation after reload', async ({ page }) => {
  const mock = await setupMockApi(page)

  // The mock commits the settlement but drops
  // its response to simulate an uncertain outcome.
  mock.state.loseNextResponse = true

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('400')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByRole('button', {
      name: 'Retry Saved Operation',
      exact: true,
    })
  ).toBeVisible()

  expect(mock.requests).toHaveLength(1)
  expect(mock.drivers[0].balance).toBe(1100)

  const original = mock.requests[0]

  const saved = await page.evaluate(
    key => sessionStorage.getItem(key),
    PENDING_KEY
  )

  expect(saved).not.toBeNull()
  expect(JSON.parse(saved!).request).toEqual(original)

  // App authentication is held in React state.
  // Reloading therefore requires login again.
  await page.reload()
  await loginAndNavigate(page)

  await expect(
    page.getByText('Pending financial operation', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Add Adjustment',
      exact: true,
    })
  ).toBeDisabled()

  await page.getByRole('button', {
    name: 'Retry Saved Operation',
    exact: true,
  }).click()

  await expect(
    page.getByText(
      'Previous settlement confirmed. No duplicate payment was created.'
    )
  ).toBeVisible()

  await expectBalance(page, DRIVER_A, 1100)

  expect(mock.requests).toHaveLength(2)
  expect(mock.requests[1]).toEqual(original)

  expect(
    mock.transactions.filter(
      transaction =>
        transaction.requestId === original.requestId
    )
  ).toHaveLength(1)

  expect(
    await page.evaluate(
      key => sessionStorage.getItem(key),
      PENDING_KEY
    )
  ).toBeNull()
})

test('DBT-18 supports responsive layout', async ({ page }) => {
  await setupMockApi(page)
  await loginAndNavigate(page)

  await expectBalance(page, DRIVER_A, 1500)

  await expect(
    section(page).getByRole('button', {
      name: 'Add Adjustment',
      exact: true,
    })
  ).toBeVisible()

  expect(
    await page.evaluate(() =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth + 1
    )
  ).toBe(true)

  await openSettlement(page)

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toBeVisible()

  const bounds = await dialog(page).boundingBox()
  const viewport = page.viewportSize()

  expect(bounds).not.toBeNull()
  expect(viewport).not.toBeNull()

  expect(bounds!.x).toBeGreaterThanOrEqual(-1)

  expect(bounds!.x + bounds!.width)
    .toBeLessThanOrEqual(viewport!.width + 1)

  await dialog(page).getByRole('button', {
    name: 'Cancel',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
})


test('DBT-19 definitive settlement rejection unlocks operations', async ({ page }) => {
  const mock = await setupMockApi(page)

  mock.state.nextConflictCode = 'DEBT_SETTLEMENT_REJECTED'

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('300')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByText(/Synthetic financial conflict/)
  ).toBeVisible()

  await expect.poll(async () =>
    page.evaluate(
      key => sessionStorage.getItem(key),
      PENDING_KEY
    )
  ).toBeNull()

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toBeEnabled()

  await expect(
    dialog(page).getByRole('button', {
      name: 'Retry Saved Operation',
      exact: true,
    })
  ).toHaveCount(0)

  expect(mock.requests).toHaveLength(1)
  expect(mock.transactions).toHaveLength(1)
  expect(mock.drivers[0].balance).toBe(1500)

  const rejectedRequest = mock.requests[0]

  await dialog(page).getByLabel('Amount (EGP)').fill('200')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(dialog(page)).toHaveCount(0)
  await expectBalance(page, DRIVER_A, 1300)

  expect(mock.requests).toHaveLength(2)

  expect(mock.requests[1].requestId)
    .not.toBe(rejectedRequest.requestId)

  expect(mock.transactions).toHaveLength(2)

  expect(
    mock.transactions.filter(
      item => item.requestId === rejectedRequest.requestId
    )
  ).toHaveLength(0)
})

test('DBT-20 unknown conflict preserves pending operation', async ({ page }) => {
  const mock = await setupMockApi(page)

  mock.state.nextConflictCode = 'UNKNOWN_FINANCIAL_CONFLICT'

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('300')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByText(/Synthetic financial conflict/)
  ).toBeVisible()

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toBeDisabled()

  await expect(
    dialog(page).getByRole('button', {
      name: 'Retry Saved Operation',
      exact: true,
    })
  ).toBeVisible()

  expect(mock.requests).toHaveLength(1)
  expect(mock.transactions).toHaveLength(1)
  expect(mock.drivers[0].balance).toBe(1500)

  const saved = await page.evaluate(
    key => sessionStorage.getItem(key),
    PENDING_KEY
  )

  expect(saved).not.toBeNull()
  expect(JSON.parse(saved!).request).toEqual(mock.requests[0])
})

test('DBT-21 request ID mismatch preserves pending operation', async ({ page }) => {
  const mock = await setupMockApi(page)

  mock.state.nextConflictCode = 'DEBT_REQUEST_ID_MISMATCH'

  await loginAndNavigate(page)
  await openSettlement(page)

  await dialog(page).getByLabel('Amount (EGP)').fill('300')

  await dialog(page).getByRole('button', {
    name: 'Confirm Payment',
    exact: true,
  }).click()

  await expect(
    dialog(page).getByText(/Synthetic financial conflict/)
  ).toBeVisible()

  await expect(
    dialog(page).getByLabel('Amount (EGP)')
  ).toBeDisabled()

  expect(mock.requests).toHaveLength(1)
  expect(mock.transactions).toHaveLength(1)
  expect(mock.drivers[0].balance).toBe(1500)

  const original = mock.requests[0]

  const saved = await page.evaluate(
    key => sessionStorage.getItem(key),
    PENDING_KEY
  )

  expect(saved).not.toBeNull()
  expect(JSON.parse(saved!).request).toEqual(original)

  await page.reload()
  await loginAndNavigate(page)

  await expect(
    page.getByText('Pending financial operation', {
      exact: true,
    })
  ).toBeVisible()

  await expect(
    page.getByRole('button', {
      name: 'Add Adjustment',
      exact: true,
    })
  ).toBeDisabled()

  const recovered = await page.evaluate(
    key => sessionStorage.getItem(key),
    PENDING_KEY
  )

  expect(recovered).not.toBeNull()
  expect(JSON.parse(recovered!).request).toEqual(original)

  expect(mock.requests).toHaveLength(1)
  expect(mock.transactions).toHaveLength(1)
})

test.describe('DBT-OFFLINE-87', () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  test(
    'Protect debt settlement while offline',
    async ({ page, context }) => {

      const mock = await setupMockApi(page)

      await loginAndNavigate(page)
      await openSettlement(page)

      const amount = dialog(page).getByLabel('Amount (EGP)')

      const submit = dialog(page).getByRole('button', {
        name: 'Confirm Payment',
        exact: true,
      })

      const warning = page.getByTestId(
        'debt-offline-warning'
      )

      await amount.fill('500')

      await expect(submit).toBeEnabled()
      await expect(warning).toHaveCount(0)

      try {
        await context.setOffline(true)

        await expect(warning).toBeVisible()
        await expect(submit).toBeDisabled()
        await expect(amount).toHaveValue('500')

        await dialog(page).locator('form').evaluate(element => {
          const form = element as HTMLFormElement
          form.requestSubmit()
        })

        await page.waitForTimeout(300)

        expect(mock.requests).toHaveLength(0)

        expect(
          await page.evaluate(
            key => sessionStorage.getItem(key),
            PENDING_KEY
          )
        ).toBeNull()

        await context.setOffline(false)

        await expect(warning).toHaveCount(0)
        await expect(submit).toBeEnabled()
        await expect(amount).toHaveValue('500')

        expect(mock.requests).toHaveLength(0)

        await submit.click()

        await expect(dialog(page)).toHaveCount(0)

        expect(mock.requests).toHaveLength(1)

        expect(mock.requests[0]).toMatchObject({
          driverId: 9901,
          amount: 500,
          settlementType: 'DriverSettlement',
        })

        await expectBalance(page, DRIVER_A, 1000)

        console.log('Debt settlement protected.')
        console.log('Manual submission confirmed once.')

      } finally {
        await context.setOffline(false)
      }
    }
  )

  test(
    'Preserve pending request ID across network loss',
    async ({ page, context }) => {

      const mock = await setupMockApi(page)

      mock.state.failNextPost = true

      await loginAndNavigate(page)
      await openSettlement(page)

      await dialog(page).getByLabel('Amount (EGP)')
        .fill('300')

      await dialog(page).getByRole('button', {
        name: 'Confirm Payment',
        exact: true,
      }).click()

      await expect(
        dialog(page).getByText(
          /Synthetic concurrent conflict/
        )
      ).toBeVisible()

      expect(mock.requests).toHaveLength(1)

      const original = mock.requests[0]

      expect(original.requestId).toBeTruthy()

      const storedBefore = await page.evaluate(
        key => sessionStorage.getItem(key),
        PENDING_KEY
      )

      expect(storedBefore).not.toBeNull()

      const retry = dialog(page).getByRole('button', {
        name: 'Retry Saved Operation',
        exact: true,
      })

      try {
        await context.setOffline(true)

        await expect(
          page.getByTestId('debt-offline-warning')
        ).toBeVisible()

        await expect(retry).toBeDisabled()

        await page.waitForTimeout(300)

        expect(mock.requests).toHaveLength(1)

        const storedOffline = await page.evaluate(
          key => sessionStorage.getItem(key),
          PENDING_KEY
        )

        expect(storedOffline).toEqual(storedBefore)

        await context.setOffline(false)

        await expect(retry).toBeEnabled()

        await page.waitForTimeout(300)

        expect(mock.requests).toHaveLength(1)

        await retry.click()

        await expect(dialog(page)).toHaveCount(0)

        await expectBalance(page, DRIVER_A, 1200)

        expect(mock.requests).toHaveLength(2)
        expect(mock.requests[1]).toEqual(original)

        expect(
          mock.transactions.filter(
            transaction =>
              transaction.requestId === original.requestId
          )
        ).toHaveLength(1)

        expect(
          await page.evaluate(
            key => sessionStorage.getItem(key),
            PENDING_KEY
          )
        ).toBeNull()

        console.log('Original request ID preserved.')
        console.log('Duplicate ledger entries: 0')
        console.log('Pending operation cleared.')

      } finally {
        await context.setOffline(false)
      }
    }
  )
})
