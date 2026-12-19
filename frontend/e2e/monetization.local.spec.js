import { expect, test } from '@playwright/test'
import {
  apiURL,
  isLocalStackEnabled,
  localStackSkipReason,
  openSignedInPage,
  registerUser,
} from './support/localStack.js'

// Creator studio on a local stack; setup is described in support/localStack.js.
test.describe('creator studio on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let creator

  test.beforeAll(async ({ playwright, baseURL }) => {
    creator = await registerUser(playwright, baseURL, 'm')
  })

  test('a failed status request shows an error with retry, not made-up eligibility data', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, creator)
    await page.route('**/api/v1/monetization/status', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' }),
    )
    await page.goto('/tr/monetization')

    const error = page.getByRole('alert').filter({ hasText: 'Üretici stüdyon yüklenemedi.' })
    await expect(error).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Başvuru Formu' })).toHaveCount(0)

    // Once the server answers again, "try again" shows the real (new user) screen.
    await page.unroute('**/api/v1/monetization/status')
    await error.getByRole('button', { name: 'Tekrar dene' }).click()
    await expect(error).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Başvuru Formu' })).toBeVisible()
    await context.close()
  })

  test('the preview sample-earning button stays in the browser', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, creator)
    const simulateCalls = []
    page.on('request', (request) => {
      if (request.url().includes('/monetization/simulate')) simulateCalls.push(request.url())
    })
    await page.goto('/tr/monetization')
    await page.getByRole('button', { name: /Simülasyon Modu/ }).click()

    await expect(page.getByText('₺1.450,00').first()).toBeVisible()
    await page.getByRole('button', { name: /Örnek ₺150 Kazanç Ekle/ }).click()
    await expect(page.getByText('₺1.600,00').first()).toBeVisible()
    expect(simulateCalls).toEqual([])
    await context.close()
  })
})
