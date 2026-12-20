import { expect, test } from '@playwright/test'
import { apiURL, callApi, isLocalStackEnabled, localStackSkipReason, openSignedInPage, registerUser } from './support/localStack.js'

// The action bar under a post, on a local stack; setup is described in support/localStack.js.
test.describe('post action bar on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let author
  let reader
  let postId

  test.beforeAll(async ({ playwright, baseURL }) => {
    author = await registerUser(playwright, baseURL, 'ba')
    reader = await registerUser(playwright, baseURL, 'br')
    const { post } = await callApi(playwright, baseURL, author, 'POST', '/posts', { text: `aksiyon cubugu ${author.runId}` })
    postId = String(post.id || post._id)
  })

  // Every bar row: the like button and the share button sit on the same line, inside the screen.
  async function barRows(page) {
    return page.evaluate(() =>
      [...document.querySelectorAll('button[aria-label="Beğen"]')]
        .filter((like) => like.offsetParent)
        .map((like) => {
          const bar = like.closest('[data-action-bar]')
          const share = bar?.querySelector('button[aria-label="Paylaş"]')
          const likeBox = like.getBoundingClientRect()
          const shareBox = share?.getBoundingClientRect()
          return { found: Boolean(bar && share), sameRow: Math.abs(likeBox.top - (shareBox?.top ?? -999)) < 2, top: likeBox.top }
        }),
    )
  }

  // Large but ordinary counts, so the bar has to fit "1.2K" likes and "45.2K" views.
  async function withLargeCounts(page) {
    await page.route(
      (url) => url.pathname.includes("/api/") && url.pathname.endsWith(`/posts/${postId}`),
      async (route) => {
        const response = await route.fetch()
        const body = await response.json()
        const post = body.post || body.data?.post || body
        post.stats = { ...(post.stats || {}), likes: 1234, comments: 87, shares: 12, views: 45210, saves: 3 }
        if (typeof post.likes === 'number') post.likes = 1234
        await route.fulfill({ response, json: body })
      },
    )
  }

  for (const viewport of [
    { width: 360, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    test(`on the post page at ${viewport.width}px the bar stays on one row with large counts`, async ({ browser, baseURL }) => {
      const { context, page } = await openSignedInPage(browser, baseURL, reader, viewport)
      await withLargeCounts(page)
      await page.goto(`/tr/posts/${postId}`)
      await expect(page.getByRole('button', { name: /Beğenenleri gör: 1,2/ }).filter({ visible: true }).first()).toBeVisible()

      const rows = await barRows(page)
      expect(rows.length).toBeGreaterThan(0)
      for (const row of rows) {
        expect(row, JSON.stringify(row)).toMatchObject({ found: true, sameRow: true })
      }

      if (viewport.width < 768) {
        // The comments sheet has the bar in its header: it must stay on one row, inside the screen.
        await page.getByRole('button', { name: 'Yorum Yap' }).filter({ visible: true }).first().click()
        await expect(page.getByPlaceholder('Yorumunu yaz...').filter({ visible: true })).toBeVisible()
        const sheetRows = await barRows(page)
        for (const row of sheetRows) {
          expect(row, JSON.stringify(row)).toMatchObject({ found: true, sameRow: true })
          expect(row.top).toBeGreaterThanOrEqual(0)
        }
      }
      await context.close()
    })
  }

  test('liking a post with no likes by keyboard keeps focus on the like button', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, reader, { width: 1440, height: 900 })
    // On the feed card, where the like count is its own button once there is a like.
    await page.goto('/tr/')
    const card = page.locator('article').filter({ hasText: `aksiyon cubugu ${author.runId}` }).first()
    const like = card.getByRole('button', { name: 'Beğen', exact: true })
    await expect(like).toHaveAttribute('aria-pressed', 'false')

    await like.focus()
    await page.keyboard.press('Enter')
    await expect(like).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Beğen')

    await page.keyboard.press('Enter')
    await expect(like).toHaveAttribute('aria-pressed', 'false')
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Beğen')
    await context.close()
  })
})
