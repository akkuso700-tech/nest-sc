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

// Group pages on a local stack; setup is described in support/localStack.js.
test.describe('group pages on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let owner
  let viewer
  let other
  let first
  let second

  // Holds the first matching request until release() is called; later ones pass.
  async function holdFirst(page, matcher) {
    let release
    const held = new Promise((resolve) => {
      release = resolve
    })
    let started
    const startedPromise = new Promise((resolve) => {
      started = resolve
    })
    let isFirst = true
    await page.route(matcher, async (route) => {
      if (isFirst) {
        isFirst = false
        started()
        await held
      }
      await route.continue()
    })
    return { release: () => release(), started: startedPromise }
  }

  test.beforeAll(async ({ playwright, baseURL }) => {
    owner = await registerUser(playwright, baseURL, 'go')
    viewer = await registerUser(playwright, baseURL, 'gv')
    other = await registerUser(playwright, baseURL, 'gz')
    const create = async (name) =>
      (await callApi(playwright, baseURL, owner, 'POST', '/groups', { name, privacy: 'public' })).group
    first = await create(`Birinci ${owner.runId}`.slice(0, 30))
    second = await create(`Ikinci ${owner.runId}`.slice(0, 30))
    await callApi(playwright, baseURL, owner, 'POST', `/groups/${first.id}/posts`, { text: 'birinci grubun gonderisi' })
    await callApi(playwright, baseURL, owner, 'POST', `/groups/${second.id}/posts`, { text: 'ikinci grubun gonderisi' })
    for (const user of [viewer, other]) {
      await callApi(playwright, baseURL, user, 'POST', `/groups/${first.id}/join`)
      await callApi(playwright, baseURL, user, 'POST', `/groups/${second.id}/join`)
    }
  })

  test('a slow answer from the previous group does not show up in the next one', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    const firstPosts = await holdFirst(page, `**/api/v1/groups/${first.id}/posts?**`)

    await page.goto(`/tr/groups/joined/${first.slug}`)
    await firstPosts.started
    await navigateInApp(page, `/tr/groups/joined/${second.slug}`)
    await expect(page.getByText('ikinci grubun gonderisi').first()).toBeVisible()

    firstPosts.release()
    await page.waitForResponse((response) => response.url().includes(`/groups/${first.id}/posts`))
    await page.waitForTimeout(700)
    await expect(page.getByText('ikinci grubun gonderisi').first()).toBeVisible()
    await expect(page.getByText('birinci grubun gonderisi')).toHaveCount(0)
    await context.close()
  })

  test('member search shows the results of the latest search', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    await page.goto(`/tr/groups/joined/${first.slug}`)
    await page.getByRole('button', { name: 'Takipçi', exact: true }).click()
    const search = page.getByPlaceholder('Üye ara')
    await expect(page.getByText(other.name).first()).toBeVisible()

    const slowSearch = await holdFirst(page, (url) => url.pathname.endsWith(`/groups/${first.id}/members`) && url.searchParams.get('q') === 'E2Ego')
    await search.fill('E2Ego')
    await slowSearch.started
    await search.fill('E2Egz')
    const memberList = page.locator('section').filter({ has: search })
    await expect(memberList.getByText(other.name)).toBeVisible()
    await expect(memberList.getByText(owner.name)).toHaveCount(0)

    slowSearch.release()
    await page.waitForResponse((response) => response.url().includes('q=E2Ego'))
    await page.waitForTimeout(700)
    await expect(memberList.getByText(other.name)).toBeVisible()
    await expect(memberList.getByText(owner.name)).toHaveCount(0)
    await context.close()
  })

  test('the group manager sees the group, its posts and both groups in the list', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, owner, { width: 1366, height: 900 })
    await page.goto(`/tr/groups/manage/${first.slug}`)
    await expect(page.locator('main').getByRole('heading', { name: first.name })).toBeVisible()
    await expect(page.getByText('birinci grubun gonderisi').first()).toBeVisible()

    await navigateInApp(page, `/tr/groups/manage/${second.slug}`)
    await expect(page.locator('main').getByRole('heading', { name: second.name })).toBeVisible()
    await expect(page.getByText('ikinci grubun gonderisi').first()).toBeVisible()
    await expect(page.getByText('birinci grubun gonderisi')).toHaveCount(0)

    await navigateInApp(page, '/tr/groups')
    const sidebar = page.locator('aside').filter({ hasText: 'Yönettiğin Gruplar' }).first()
    await expect(sidebar.getByText(first.name)).toBeVisible()
    await expect(sidebar.getByText(second.name)).toBeVisible()
    await context.close()
  })

  test('a member sees joined groups and their posts on the groups page', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    await page.goto('/tr/groups')
    await expect(page.getByRole('link', { name: new RegExp(first.name) }).first()).toBeVisible()
    await expect(page.getByText('ikinci grubun gonderisi').first()).toBeVisible()
    await context.close()
  })

  test('the groups feed shows posts from every joined group and pages without repeats', async ({ browser, baseURL, playwright }) => {
    const reader = await registerUser(playwright, baseURL, 'gr')
    const groups = []
    for (const label of ['Uc', 'Dort', 'Bes']) {
      const { group } = await callApi(playwright, baseURL, owner, 'POST', '/groups', { name: `${label} ${owner.runId}`.slice(0, 30), privacy: 'public' })
      groups.push(group)
      await callApi(playwright, baseURL, reader, 'POST', `/groups/${group.id}/join`)
    }
    // 12 posts in the last group, one in each of the others.
    await callApi(playwright, baseURL, owner, 'POST', `/groups/${groups[0].id}/posts`, { text: 'ucuncu grup gonderisi' })
    await callApi(playwright, baseURL, owner, 'POST', `/groups/${groups[1].id}/posts`, { text: 'dorduncu grup gonderisi' })
    for (let index = 1; index <= 12; index += 1) {
      await callApi(playwright, baseURL, owner, 'POST', `/groups/${groups[2].id}/posts`, { text: `besinci grup gonderisi ${index}` })
    }

    const { context, page } = await openSignedInPage(browser, baseURL, reader, { width: 1366, height: 900 })
    await page.goto('/tr/groups')
    const feed = page.locator('main')
    await expect(feed.getByText('besinci grup gonderisi 12', { exact: true })).toBeVisible()

    // Load everything, then every post must be there exactly once.
    const more = feed.getByRole('button', { name: 'Tümü', exact: true })
    while (await more.isVisible().catch(() => false)) {
      await more.click()
      await page.waitForLoadState('networkidle')
    }
    const expected = ['ucuncu grup gonderisi', 'dorduncu grup gonderisi']
    for (let index = 1; index <= 12; index += 1) expected.push(`besinci grup gonderisi ${index}`)
    for (const text of expected) {
      await expect(feed.getByText(text, { exact: true }), text).toHaveCount(1)
    }
    await context.close()
  })
})
