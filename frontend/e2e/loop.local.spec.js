import { expect, test } from '@playwright/test'
import {
  apiURL,
  isLocalStackEnabled,
  localStackSkipReason,
  navigateInApp,
  openSignedInPage,
  registerUser,
} from './support/localStack.js'

// The Loop page on a local stack; setup is described in support/localStack.js.
// The local stack has no video processing, so the Loop feed itself is answered by the test.
function loopPost(id) {
  return {
    id,
    _id: id,
    contentType: 'loop',
    text: `loop ${id}`,
    privacy: 'public',
    createdAt: new Date().toISOString(),
    author: { id: `author-${id}`, username: `yazar${id}`, firstName: 'Loop', lastName: id },
    media: [{ type: 'video', url: '', hlsUrl: '', posterUrl: '' }],
    stats: { likes: 0, comments: 0, shares: 0, saves: 0, views: 0 },
  }
}

const slides = (page) => page.locator('[data-loop-slide-index]')

test.describe('loop page on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.describe.configure({ mode: 'serial' })

  let viewer

  test.beforeAll(async ({ playwright, baseURL }) => {
    viewer = await registerUser(playwright, baseURL, 'lv')
  })

  test('a late "load more" from the previous tab is not added to the tab now open', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    let resolveLatePage
    const latePageDone = new Promise((resolve) => {
      resolveLatePage = resolve
    })
    let latePageRequested = false

    await page.route('**/api/v1/posts/feed**', async (route) => {
      const url = new URL(route.request().url())
      if (url.searchParams.get('view') !== 'loop') return route.continue()
      const mode = url.searchParams.get('loopMode') || 'explore'
      const body = (posts, nextCursor = null) =>
        route.fulfill({
          json: { posts, pagination: { hasMore: Boolean(nextCursor), nextCursor, nextOffset: null } },
        })
      if (mode === 'explore' && url.searchParams.get('cursor')) {
        latePageRequested = true
        await new Promise((resolve) => setTimeout(resolve, 2500))
        await body([loopPost('kesfet3'), loopPost('kesfet4')])
        resolveLatePage()
        return undefined
      }
      if (mode === 'explore') return body([loopPost('kesfet1'), loopPost('kesfet2')], 'kesfet-sayfa-2-imleci')
      return body([loopPost('takip1')])
    })

    await page.goto('/tr/loop')
    await expect(slides(page).first()).toBeAttached()
    // Reach the end of the first page so the next one is asked for.
    for (let attempt = 0; attempt < 10 && !latePageRequested; attempt += 1) {
      const box = await slides(page).filter({ visible: true }).first().boundingBox()
      if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.wheel(0, 1500)
      await page.waitForTimeout(200)
    }
    expect(latePageRequested, 'the next Keşfet page was requested').toBe(true)

    // On desktop the tabs scroll away with the videos: back to the top to reach them.
    await slides(page).first().evaluate((slide) => {
      let node = slide.parentElement
      while (node && node.scrollTop === 0) node = node.parentElement
      if (node) node.scrollTop = 0
    })
    await page.getByRole('button', { name: 'Takipte', exact: true }).filter({ visible: true }).first().click()
    await expect(slides(page)).not.toHaveCount(0)
    await page.waitForTimeout(300)
    const followingSlides = await slides(page).count()

    await latePageDone
    await page.waitForTimeout(500)
    expect(await slides(page).count(), 'Takipte must not gain the late Keşfet page').toBe(followingSlides)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })

  test('a linked video comes first, and coming back shows the feed without asking again', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, viewer, { width: 1366, height: 900 })
    const feedRequests = []
    await page.route('**/api/v1/posts/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/posts/paylasilan')) return route.fulfill({ json: { post: loopPost('paylasilan'), comments: [] } })
      if (!url.pathname.endsWith('/posts/feed') || url.searchParams.get('view') !== 'loop') return route.continue()
      feedRequests.push(url.search)
      const posts = ['akis1', 'akis2', 'akis3', 'akis4', 'akis5'].map(loopPost)
      return route.fulfill({ json: { posts, pagination: { hasMore: false } } })
    })

    await page.goto('/tr/loop?post=paylasilan')
    await expect(slides(page).first()).toContainText('loop paylasilan')
    // The linked video and the five from the feed, with no ad slides in between.
    await expect(slides(page)).toHaveCount(6)
    expect(await page.locator('ins.adsbygoogle').count(), 'ad slots').toBe(0)

    await page.goto('/tr/loop')
    await expect(slides(page).first()).toContainText('loop akis1')
    const requestsBefore = feedRequests.length
    await navigateInApp(page, '/tr/notifications')
    await expect(page).toHaveURL(/notifications/)
    await navigateInApp(page, '/tr/loop')
    await expect(slides(page).first()).toContainText('loop akis1')
    await page.waitForTimeout(500)
    expect(feedRequests.length, 'no new request within 30 seconds').toBe(requestsBefore)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })
})
