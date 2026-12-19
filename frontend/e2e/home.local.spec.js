import { expect, test } from '@playwright/test'
import {
  apiURL,
  callApi,
  isLocalStackEnabled,
  localStackSkipReason,
  navigateInApp,
  openSignedInPage,
  registerUser,
  TEST_PASSWORD,
} from './support/localStack.js'

// Home page on a local stack; setup is described in support/localStack.js.
test.describe('home page on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let first
  let second
  let author

  test.beforeAll(async ({ playwright, baseURL }) => {
    author = await registerUser(playwright, baseURL, 'ha')
    first = await registerUser(playwright, baseURL, 'h1')
    second = await registerUser(playwright, baseURL, 'h2')
    await callApi(playwright, baseURL, first, 'POST', `/users/profile/${author.username}/follow`)
  })

  const feedTab = (page, name) => page.locator('main').getByText(name, { exact: true })

  test('after signing out, the next account in the same tab never sees the previous account\'s feed', async ({ browser, baseURL, playwright }) => {
    const followersOnly = `yalnizca takipciler ${author.runId}`
    await callApi(playwright, baseURL, author, 'POST', '/posts', { text: followersOnly, privacy: 'followers' })

    const { context, page } = await openSignedInPage(browser, baseURL, first, { width: 1366, height: 900 })
    await page.goto('/tr/')
    await feedTab(page, 'Takipte').click()
    await expect(page.getByText(followersOnly, { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Profilim' }).click()
    await page.getByText('Çıkış Yap', { exact: true }).click()
    await expect(page.getByRole('button', { name: 'Profilim' })).toHaveCount(0)

    // The second account's feed answers slowly, so anything on screen meanwhile came from a cache.
    await page.route('**/api/v1/posts/feed**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      await route.continue()
    })
    await navigateInApp(page, '/tr/login')
    await page.getByLabel('E-posta veya Kullanıcı Adı').fill(second.username)
    await page.getByRole('button', { name: 'İleri', exact: true }).click()
    await page.getByLabel('Şifre', { exact: true }).fill(TEST_PASSWORD)
    await page.getByRole('button', { name: 'Giriş Yap', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Profilim' })).toBeVisible()

    await feedTab(page, 'Takipte').click()
    await page.waitForTimeout(800)
    const main = page.locator('main')
    // Counted once, while the slow response is still pending (an auto-retrying expect would wait it out).
    expect(await main.getByText(followersOnly).count(), 'previous account\'s followers-only post').toBe(0)
    expect(await main.getByRole('button', { name: 'Takibi Bırak' }).count(), 'previous account\'s follow state').toBe(0)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })

  test('the feed tabs can be reached and chosen with the keyboard', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, first, { width: 1366, height: 900 })
    await page.goto('/tr/')
    const tabs = page.locator('main').getByRole('tablist')
    await expect(tabs.getByRole('tab', { name: 'Keşfet' })).toHaveAttribute('aria-selected', 'true')
    await tabs.getByRole('tab', { name: 'Takipte' }).focus()
    await page.keyboard.press('Enter')
    await expect(tabs.getByRole('tab', { name: 'Takipte' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByText(`yalnizca takipciler ${author.runId}`, { exact: true })).toBeVisible()
    await context.close()
  })

  test('scrolling loads the next page once, and coming back shows the feed without asking again', async ({ browser, baseURL, playwright }) => {
    for (let index = 1; index <= 15; index += 1) {
      await callApi(playwright, baseURL, author, 'POST', '/posts', { text: `sayfa gonderisi ${index} ${author.runId}` })
    }
    const { context, page } = await openSignedInPage(browser, baseURL, first, { width: 1366, height: 900 })
    const followingRequests = []
    const adRequests = []
    page.on('request', (request) => {
      if (/googlesyndication|doubleclick|adservice\.google/.test(request.url())) adRequests.push(request.url())
    })
    page.on('request', (request) => {
      if (request.url().includes('/posts/feed') && request.url().includes('view=following')) followingRequests.push(request.url())
    })
    await page.goto('/tr/')
    await page.locator('main').getByRole('tab', { name: 'Takipte' }).click()
    const main = page.locator('main')
    await expect(main.getByText(new RegExp(`sayfa gonderisi \\d+ ${author.runId}`)).first()).toBeVisible()

    // 16 posts by the author, ranked: the second page comes in while scrolling, nothing twice.
    // Cards off screen are drawn lazily, so read their text content rather than what is painted.
    const expected = [`yalnizca takipciler ${author.runId}`]
    for (let index = 1; index <= 15; index += 1) expected.push(`sayfa gonderisi ${index} ${author.runId}`)
    const readCards = () => main.locator('article').evaluateAll((nodes) => nodes.map((node) => node.textContent || ''))
    let cardTexts = await readCards()
    for (let attempt = 0; attempt < 15 && expected.some((text) => !cardTexts.some((card) => card.includes(text))); attempt += 1) {
      await page.mouse.wheel(0, 4000)
      await page.waitForTimeout(400)
      cardTexts = await readCards()
    }
    for (const text of expected) {
      expect(cardTexts.filter((cardText) => cardText.includes(text)).length, text).toBe(1)
    }
    // No ad slots between the posts, and nothing asked of the ad network.
    expect(await page.locator('ins.adsbygoogle').count(), 'ad slots').toBe(0)
    expect(adRequests, 'ad network requests').toEqual([])
    const requestsAfterScroll = followingRequests.length
    expect(requestsAfterScroll).toBeGreaterThanOrEqual(2)

    await navigateInApp(page, '/tr/notifications')
    await expect(page).toHaveURL(/notifications/)
    await navigateInApp(page, '/tr/')
    await main.getByRole('tab', { name: 'Takipte' }).click()
    expect((await readCards()).filter((card) => card.includes(expected[0])).length, 'shown from cache at once').toBe(1)
    await page.waitForTimeout(500)
    expect(followingRequests.length, 'no new request within 30 seconds').toBe(requestsAfterScroll)
    await context.close()
  })
})
