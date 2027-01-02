import { expect, test } from '@playwright/test'

for (const lang of ['ar', 'en']) {
  test('Traffic reviews and check history / ' + lang, async ({ page }) => {
    const ar = lang === 'ar'
    await page.addInitScript(language => localStorage.setItem('carrr.language', language), lang)
    const record = {
      checkId: 8, vehicleId: 7, plate: 'TEST-007', observedAt: '2025-01-02T02:00:00Z',
      fineCount: 4, total: 70000, settlement: 0, previousCount: 3, previousTotal: 80000,
      difference: -10000, countChange: 1,
    }
    let resolved = false
    let sent: unknown
    await page.route('**/api/**', async route => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const reply = (json: unknown) => route.fulfill({ json })
      if (path === '/api/auth/login') return reply({
        trafficEnabled: true, token: 'synthetic', role: 'Owner',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      })
      if (path === '/api/traffic/alerts/count') return reply(resolved ? 0 : 1)
      if (path === '/api/traffic/alerts') return reply(resolved ? [] : [record])
      if (path === '/api/traffic/alerts/8/resolve') {
        resolved = request.method() === 'POST' && request.postDataJSON().notes === 'Reviewed'
        return route.fulfill({ status: resolved ? 204 : 409 })
      }
      if (path === '/api/traffic/checks') return reply([
        { ...record, actor: 'owner', status: 'resolved', resolvedBy: 'owner', notes: 'Reviewed' },
        { ...record, checkId: 6, actor: 'provider', observedAt: null, checkedAt: record.observedAt, status: 'failed' },
      ])
      if (path === '/api/vehicles') return reply([{ vehicleId: 7, licensePlate: record.plate }])
      if (path === '/api/traffic/observations') {
        sent = request.postDataJSON()
        return reply({ outcome: 'Recorded' })
      }
      return route.fulfill({ status: 503 })
    })
    await page.goto('/login')
    await page.locator('#password').fill('synthetic')
    await page.locator('form button[type=submit]').click()
    await page.locator('header a[href="/traffic"]').first().click()
    const card = page.getByRole('article')
    await expect(card.getByText(record.plate)).toBeVisible()
    await expect(card.locator('a[href="/history?vehicleId=7"]')).toBeVisible()
    await expect(card.locator('a[target="_blank"]')).toHaveAttribute('href', 'https://ppo.gov.eg/tr')
    await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    const resolve = card.getByRole('button', { name: ar ? 'تمت المراجعة' : 'Mark as reviewed' })
    await expect(resolve).toBeDisabled()
    await card.locator('textarea').fill('Reviewed')
    await resolve.click()
    await expect(page.getByText(ar ? 'مفيش تنبيهات معلّقة' : 'No pending alerts')).toBeVisible()
    await page.getByRole('button', { name: ar ? 'سجل الفحوصات' : 'Check history' }).click()
    await expect(page.locator('article')).toHaveCount(2)
    await expect(page.getByText(ar ? 'فشل الفحص' : 'Check failed')).toBeVisible()
    await page.getByRole('button', { name: ar ? 'تسجيل فحص' : 'Record a check' }).click()
    await page.locator('select[name=vehicle]').selectOption('7')
    await page.locator('input[name=count]').fill(ar ? '٤' : '4')
    await page.locator('input[name=total]').fill(ar ? '٧٠٠٫٥٠' : '700.50')
    await page.locator('input[name=settlement]').fill('0')
    await page.locator('form button[type=submit]').click()
    await expect.poll(() => sent).toMatchObject({
      vehicleId: 7, plate: record.plate, reading: { count: 4, total: 70050, settlement: 0 },
    })
  })
}
