import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

test.skip(
  process.env.CARRR_PRODUCTION_SMOKE !== '1',
  'Production release CI only'
)

async function navigate(page: Page, path: string) {
  await page.evaluate(path => {
    window.history.pushState(window.history.state, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

test('API-01 production release browser smoke', async ({ page, baseURL }) => {
  test.setTimeout(90000)

  if (
    process.env.GITHUB_ACTIONS !== 'true' ||
    baseURL !== 'http://127.0.0.1:5087'
  ) {
    throw new Error('Unsafe smoke test environment')
  }

  const password = process.env.CARRR_SMOKE_PASSWORD
  const vehicleId = process.env.CARRR_SMOKE_VEHICLE_ID

  if (!password || !vehicleId) {
    throw new Error('Missing temporary test configuration')
  }

  await page.goto('/login')

  await page.locator('input[type="password"]').fill(password)

  await page.getByRole('button', {
    name: 'Sign in',
    exact: true,
  }).click()

  await page.waitForURL('**/dashboard')

  await expect(
    page.getByText('Monthly Revenue Progress', { exact: true })
  ).toBeVisible({ timeout: 20000 })

  await navigate(page, '/settings')

  await expect(
    page.locator('section').getByRole('heading', { name: 'Settings', exact: true })
  ).toBeVisible()

  await expect(
    page.locator('dl').getByText('Owner', { exact: true })
  ).toHaveCount(2, { timeout: 20000 })

  const monthly = page.getByRole('button', {
    name: 'Monthly',
    exact: true,
  })

  await monthly.click()
  await expect(monthly).toHaveAttribute('aria-pressed', 'true')

  await navigate(page, '/history')

  const vehicle = page.getByLabel('Vehicle', { exact: true })

  await expect(vehicle).toBeEnabled({ timeout: 20000 })
  await vehicle.selectOption(vehicleId)

  await expect(
    page.getByText('Records found: 0', { exact: true })
  ).toBeVisible({ timeout: 20000 })

  await expect(
    page.getByText('No records.', { exact: true })
  ).toBeVisible()

  await navigate(page, '/reports')

  await page.getByRole('button', {
    name: 'Fleet report',
    exact: true,
  }).click({ timeout: 20000 })

  await page.getByRole('button', {
    name: 'Prepare report',
    exact: true,
  }).click()

  const image = page.getByRole('img', {
    name: 'Report image 1',
    exact: true,
  })

  await expect(image).toBeVisible({ timeout: 20000 })

  const png = await image.evaluate(async element => {
    const response = await fetch(
      (element as HTMLImageElement).src
    )

    const blob = await response.blob()
    const bytes = new Uint8Array(await blob.arrayBuffer())

    return {
      type: blob.type,
      size: blob.size,
      signature: Array.from(bytes.slice(0, 8)),
    }
  })

  expect(png.type).toBe('image/png')
  expect(png.size).toBeGreaterThan(1000)
  expect(png.signature).toEqual(
    [137, 80, 78, 71, 13, 10, 26, 10]
  )

  await expect(
    page.getByRole('link', {
      name: 'Download image 1',
      exact: true,
    })
  ).toBeVisible()

  await navigate(page, '/settings')

  await expect(
    page.getByRole('button', {
      name: 'Monthly',
      exact: true,
    })
  ).toHaveAttribute('aria-pressed', 'true')
})
