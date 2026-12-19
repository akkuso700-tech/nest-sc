import { expect, test } from '@playwright/test'
import {
  apiURL,
  callApi,
  isLocalStackEnabled,
  localStackSkipReason,
  navigateInApp,
  openSignedInPage,
  registerUser,
} from './support/localStack.js'

// The post page on a local stack; setup is described in support/localStack.js.
test.describe('post page on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let author
  let reader

  test.beforeAll(async ({ playwright, baseURL }) => {
    author = await registerUser(playwright, baseURL, 'da')
    reader = await registerUser(playwright, baseURL, 'dr')
    await callApi(playwright, baseURL, reader, 'POST', `/users/profile/${author.username}/follow`)
  })

  test('a post opened before shows at once when opened again, with the comment written on it', async ({ browser, baseURL, playwright }) => {
    const text = `detay gonderisi ${author.runId}`
    const { post } = await callApi(playwright, baseURL, author, 'POST', '/posts', { text })
    const postId = String(post.id || post._id)

    const { context, page } = await openSignedInPage(browser, baseURL, reader, { width: 1366, height: 900 })
    await page.goto(`/tr/posts/${postId}`)
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible()

    const comment = `detay yorumu ${author.runId}`
    await page.getByPlaceholder('Yorumunu yaz...').filter({ visible: true }).fill(comment)
    await page.getByRole('button', { name: 'Yorumu gönder' }).filter({ visible: true }).click()
    await expect(page.getByText(comment).filter({ visible: true }).first()).toBeVisible()

    await navigateInApp(page, '/tr/notifications')
    await expect(page.getByText(text)).toHaveCount(0)

    // Opening it again: the detail answers slowly, so what shows meanwhile came from the cache.
    const detailRequests = []
    await page.route(
      (url) => url.pathname.endsWith(`/posts/${postId}`),
      async (route) => {
        detailRequests.push(route.request().url())
        await new Promise((resolve) => setTimeout(resolve, 2500))
        await route.continue()
      },
    )
    await navigateInApp(page, `/tr/posts/${postId}`)
    await page.waitForTimeout(600)
    expect(await page.getByText(text).filter({ visible: true }).count(), 'post shown at once').toBeGreaterThan(0)
    expect(await page.getByText(comment).filter({ visible: true }).count(), 'comment shown at once').toBeGreaterThan(0)
    // ...and it is still refreshed, so a like made elsewhere does not stay stale.
    await expect.poll(() => detailRequests.length).toBeGreaterThan(0)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })

  test('a comment written in a card\'s quick comments is on the post page at once', async ({ browser, baseURL, playwright }) => {
    const text = `kart gonderisi ${author.runId}`
    const { post } = await callApi(playwright, baseURL, author, 'POST', '/posts', { text })
    const postId = String(post.id || post._id)

    const { context, page } = await openSignedInPage(browser, baseURL, reader, { width: 1366, height: 900 })
    await page.goto('/tr/')
    await page.locator('main').getByRole('tab', { name: 'Takipte' }).click()
    const card = page.locator('article').filter({ hasText: text })
    await card.getByRole('button', { name: 'Yorum' }).first().click()
    const comment = `kart yorumu ${author.runId}`
    await page.getByPlaceholder('Yorumunu yaz...').filter({ visible: true }).fill(comment)
    await page.getByRole('button', { name: 'Yorumu gönder' }).filter({ visible: true }).click()
    await expect(page.getByText(comment).filter({ visible: true }).first()).toBeVisible()
    await page.keyboard.press('Escape')

    await page.route(
      (url) => url.pathname.endsWith(`/posts/${postId}`),
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 2500))
        await route.continue()
      },
    )
    await navigateInApp(page, `/tr/posts/${postId}`)
    await page.waitForTimeout(600)
    const dialog = page.getByRole('dialog').filter({ hasText: text })
    expect(await dialog.getByText(comment).filter({ visible: true }).count(), 'comment shown at once').toBeGreaterThan(0)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })
})
