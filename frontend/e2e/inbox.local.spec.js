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

// Header unread badges on a local stack; setup is described in support/localStack.js.
test.describe('header inbox badges on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)

  test('badges load once, update live and clear from the dropdown', async ({ browser, baseURL, playwright }) => {
    const owner = await registerUser(playwright, baseURL, 'ib')
    const follower = await registerUser(playwright, baseURL, 'if')
    const { context, page } = await openSignedInPage(browser, baseURL, owner, { width: 1366, height: 900 })

    const summaryRequests = []
    page.on('request', (request) => {
      const url = request.url()
      if (url.includes('/api/v1/notifications?') && url.includes('limit=100')) summaryRequests.push(url)
    })

    await page.goto('/tr')
    const bell = page.getByRole('button', { name: 'Bildirimler', exact: true })
    await expect(bell).toBeVisible()
    const bellBadge = bell.locator('xpath=..').locator('span.bg-rose-500')
    await expect(bellBadge).toHaveCount(0)
    await page.waitForLoadState('networkidle')
    const requestsAfterLoad = summaryRequests.length
    expect(requestsAfterLoad).toBeGreaterThan(0)

    // Moving between pages reuses the cached data instead of refetching it each time.
    for (const path of ['/tr/groups', '/tr/search', '/tr']) {
      await navigateInApp(page, path)
      await expect(bell).toBeVisible()
    }
    await page.waitForTimeout(500)
    expect(summaryRequests.length).toBe(requestsAfterLoad)

    // A new follower shows up on the badge without a reload.
    await callApi(playwright, baseURL, follower, 'POST', `/users/profile/${owner.username}/follow`)
    await expect(bellBadge).toHaveText('1')

    await bell.click()
    await page.getByRole('button', { name: 'Hepsi okundu' }).click()
    await expect(bellBadge).toHaveCount(0)

    // The notifications page reads the same cache: the follow is there, already read.
    await navigateInApp(page, '/tr/notifications')
    await expect(page.getByText(follower.name).first()).toBeVisible()
    await expect(bellBadge).toHaveCount(0)
    await context.close()
  })
  test('the post page header shows the same live badge', async ({ browser, baseURL, playwright }) => {
    const owner = await registerUser(playwright, baseURL, 'ip')
    const followers = [await registerUser(playwright, baseURL, 'i1'), await registerUser(playwright, baseURL, 'i2')]
    const created = await callApi(playwright, baseURL, owner, 'POST', '/posts', { text: `inbox badge ${owner.runId}` })
    const postId = (created.post || created.data?.post || created.data)?._id || created.post?.id
    expect(postId).toBeTruthy()
    await callApi(playwright, baseURL, followers[0], 'POST', `/users/profile/${owner.username}/follow`)

    const { context, page } = await openSignedInPage(browser, baseURL, owner, { width: 1440, height: 900 })
    await page.goto(`/tr/posts/${postId}`)
    const bellLink = page.locator('aside').getByRole('link', { name: 'Bildirimler', exact: true })
    const badge = bellLink.locator('xpath=..').locator('span.bg-rose-500')
    await expect(badge).toHaveText('1')

    await callApi(playwright, baseURL, followers[1], 'POST', `/users/profile/${owner.username}/follow`)
    await expect(badge).toHaveText('2')
    await context.close()
  })
  test('the messages page and the header badge stay in step', async ({ browser, baseURL, playwright }) => {
    const owner = await registerUser(playwright, baseURL, 'mo')
    const first = await registerUser(playwright, baseURL, 'm1')
    const second = await registerUser(playwright, baseURL, 'm2')
    await callApi(playwright, baseURL, first, 'POST', '/messages', { recipientId: owner.id, text: 'ilk selam' })
    await callApi(playwright, baseURL, second, 'POST', '/messages', { recipientId: owner.id, text: 'ikinci selam' })

    const { context, page } = await openSignedInPage(browser, baseURL, owner, { width: 1366, height: 900 })
    const conversationRequests = []
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/messages/conversations?')) conversationRequests.push(request.url())
    })
    await page.goto('/tr/messages')

    const headerButton = page.getByRole('button', { name: 'Mesajlar', exact: true })
    const headerBadge = headerButton.locator('xpath=..').locator('span.bg-rose-500')
    const row = (user) =>
      page.locator('div').filter({ has: page.getByText(user.name, { exact: true }) })
        .filter({ has: page.getByRole('button', { name: 'Sohbet işlemleri' }) }).last()
    const rowBadge = (user) => row(user).locator('span.bg-rose-500')

    // The newest conversation opens by itself on desktop and is read: both badges drop at once.
    await expect(page.getByText('ikinci selam').last()).toBeVisible()
    await expect(rowBadge(second)).toHaveCount(0)
    await expect(rowBadge(first)).toHaveText('1')
    await expect(headerBadge).toHaveText('1')

    // One request per incoming message, shared by the page and the header.
    await page.waitForLoadState('networkidle')
    const before = conversationRequests.length
    await callApi(playwright, baseURL, first, 'POST', '/messages', { recipientId: owner.id, text: 'yine ben' })
    await expect(rowBadge(first)).toHaveText('2')
    await expect(headerBadge).toHaveText('2')
    await page.waitForTimeout(700)
    expect(conversationRequests.length - before).toBe(1)

    // Deleting a conversation also takes its unread messages off the header badge.
    await row(first).getByRole('button', { name: 'Sohbet işlemleri' }).click()
    await page.getByRole('button', { name: 'Sohbeti Sil' }).click()
    await expect(row(first)).toHaveCount(0)
    await expect(headerBadge).toHaveCount(0)
    await context.close()
  })
})
