import { test, expect } from '@playwright/test'

test('AUTH-01: protected dashboard requires authentication', async ({ page }) => {
  await page.goto('/dashboard')

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible()
})

test('AUTH-02: login page renders without runtime errors', async ({ page }) => {
  const errors: string[] = []

  page.on('pageerror', error => {
    errors.push(error.message)
  })

  const response = await page.goto('/')

  expect(response?.ok()).toBe(true)

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible()

  expect(errors).toEqual([])
})

test('UI-01: login page has no horizontal overflow', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.locator('input[type="password"]')
  ).toBeVisible()

  await page.evaluate(() => document.fonts.ready)

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))

  expect(dimensions.content).toBeLessThanOrEqual(
    dimensions.viewport + 1
  )
})

test('API-01: unauthenticated vehicle request is rejected', async ({ request }) => {
  const response = await request.get('/api/vehicles')

  expect(response.status()).toBe(401)
})