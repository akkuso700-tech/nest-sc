import { expect, test } from '@playwright/test'
import {
  apiURL,
  isLocalStackEnabled,
  localStackSkipReason,
  navigateInApp,
  callApi,
  openSignedInPage,
  registerUser,
} from './support/localStack.js'

// Profile pages on a local stack; setup is described in support/localStack.js.
test.describe('profile pages on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let viewer
  let bob
  let carol

  test.beforeAll(async ({ playwright, baseURL }) => {
    viewer = await registerUser(playwright, baseURL, 'pv')
    bob = await registerUser(playwright, baseURL, 'pb')
    carol = await registerUser(playwright, baseURL, 'pc')
  })

  const profileHeading = (page) => page.locator('main').getByRole('heading', { level: 1 }).first()

  test('a visited profile shows at once when coming back; a language switch does not reload it', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    const bobProfileUrl = `**/api/v1/users/profile/${bob.username}`
    const bobRequests = []
    page.on('request', (request) => {
      if (request.method() === 'GET' && request.url().endsWith(`/users/profile/${bob.username}`)) {
        bobRequests.push(request.url())
      }
    })

    await page.goto(`/tr/u/${bob.username}`)
    await expect(profileHeading(page)).toContainText(bob.name)
    await navigateInApp(page, `/tr/u/${carol.username}`)
    await expect(profileHeading(page)).toContainText(carol.name)

    // Coming back: even with a slow server the cached profile is on screen right away.
    await page.route(bobProfileUrl, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 4000))
      await route.continue()
    })
    await navigateInApp(page, `/tr/u/${bob.username}`)
    await expect(profileHeading(page)).toContainText(bob.name, { timeout: 1500 })
    await page.unroute(bobProfileUrl)
    await page.waitForLoadState('networkidle')

    // Switching the language keeps the same profile data.
    const requestsBeforeLanguage = bobRequests.length
    await navigateInApp(page, `/en/u/${bob.username}`)
    await expect(page.locator('html')).toHaveAttribute('lang', /en/)
    await expect(profileHeading(page)).toContainText(bob.name)
    await page.waitForTimeout(700)
    expect(bobRequests.length).toBe(requestsBeforeLanguage)
    await context.close()
  })

  test('a slow follow answer does not replace the profile opened meanwhile', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    let releaseFollow
    const followHeld = new Promise((resolve) => {
      releaseFollow = resolve
    })
    await page.route(`**/api/v1/users/profile/${bob.username}/follow`, async (route) => {
      await followHeld
      await route.continue()
    })

    await page.goto(`/tr/u/${bob.username}`)
    await expect(profileHeading(page)).toContainText(bob.name)
    await page.getByRole('button', { name: 'Takip Et', exact: true }).first().click()

    await navigateInApp(page, `/tr/u/${carol.username}`)
    await expect(profileHeading(page)).toContainText(carol.name)

    releaseFollow()
    await page.waitForResponse((response) => response.url().endsWith(`/users/profile/${bob.username}/follow`))
    await page.waitForTimeout(700)
    await expect(profileHeading(page)).toContainText(carol.name)
    await expect(page.getByRole('button', { name: 'Takip Et', exact: true }).first()).toBeVisible()

    // Back on Bob's page, the follow that went through is shown.
    await navigateInApp(page, `/tr/u/${bob.username}`)
    await expect(profileHeading(page)).toContainText(bob.name)
    await expect(page.getByRole('button', { name: 'Takibi Bırak', exact: true }).first()).toBeVisible()
    await context.close()
  })

  test('your own profile shows changes made elsewhere when you come back', async ({ browser, baseURL, playwright }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    await page.goto('/tr/profile')
    await expect(profileHeading(page)).toContainText(viewer.name)

    const bio = `yeni bio ${viewer.runId}`
    await callApi(playwright, baseURL, viewer, 'PATCH', '/users/me/profile', { bio })
    await navigateInApp(page, `/tr/u/${carol.username}`)
    await expect(profileHeading(page)).toContainText(carol.name)
    await navigateInApp(page, '/tr/profile')
    await expect(profileHeading(page)).toContainText(viewer.name)
    await expect(page.getByText(bio).filter({ visible: true }).first()).toBeVisible()
    await context.close()
  })
})
