import { expect } from '@playwright/test'
import process from 'node:process'

// Shared setup for end-to-end checks against a LOCAL development stack. They create
// throwaway accounts, so they never run against demo or live sites:
//   backend : NODE_ENV=development, MONGODB_URI=<throwaway db>, REDIS_URL=<empty redis db>,
//             PORT=<backend port>, CLIENT_URL=<frontend url>  (email verification is bypassed in development)
//   frontend: VITE_API_URL=<backend url>/api/v1 npm run dev -- --port <frontend port>
//   run     : E2E_LOCAL_BACKEND=1 E2E_BASE_URL=<frontend url> E2E_API_URL=<backend url> \
//             npx playwright test messages.local lounge.local monetization.local inbox.local profile.local groups.local home.local postDetail.local loop.local --project=chromium
export const isLocalStackEnabled = process.env.E2E_LOCAL_BACKEND === '1'
// The frontend calls the API directly on localhost, so test setup talks to the same backend.
export const apiURL = String(process.env.E2E_API_URL || '').replace(/\/$/, '')
export const localStackSkipReason = 'Set E2E_LOCAL_BACKEND=1 and E2E_API_URL for a local development stack.'

// Chromium flags for a fake microphone/camera (used with test.use at file level).
export const fakeMediaLaunchOptions = {
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
}

// Test-only password for the throwaway accounts created below.
export const TEST_PASSWORD = 'e2e-Local-Only-123'

// Registering signs the new user in (auth cookies), so the session is kept and reused:
// no separate logins, which keeps the run well under the login rate limit.
export async function registerUser(playwright, baseURL, label) {
  const request = await playwright.request.newContext({ baseURL })
  const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const username = `e2e_${label}_${runId}`.slice(0, 30)
  const response = await request.post(`${apiURL}/api/v1/auth/register`, {
    headers: { origin: baseURL },
    data: {
      firstName: `E2E${label}`,
      lastName: 'Tester',
      email: `${username}@example.test`,
      password: TEST_PASSWORD,
      birthDate: '1990-01-01',
      username,
      locale: 'tr',
    },
  })
  expect(response.status(), await response.text()).toBeLessThan(300)
  const payload = await response.json()
  const user = payload.user || payload.data?.user
  const storageState = await request.storageState()
  await request.dispose()
  return { id: String(user.id || user._id), username: user.username, name: `E2E${label} Tester`, runId, storageState }
}

// Authenticated API call as `user` (cookie session + same-site origin for the CSRF check).
export async function callApi(playwright, baseURL, user, method, path, data) {
  const request = await playwright.request.newContext({ baseURL, storageState: user.storageState })
  const response = await request.fetch(`${apiURL}/api/v1${path}`, {
    method,
    headers: { origin: baseURL },
    ...(data ? { data } : {}),
  })
  expect(response.status(), await response.text()).toBeLessThan(300)
  const payload = await response.json()
  await request.dispose()
  return payload
}

export async function openSignedInPage(browser, baseURL, user, viewport, extraOptions = {}) {
  const context = await browser.newContext({
    baseURL,
    storageState: user.storageState,
    ...(viewport ? { viewport } : {}),
    ...extraOptions,
  })
  // Answer the cookie banner up front so it does not cover page controls.
  await context.addInitScript(() => {
    window.localStorage.setItem(
      'nest_cookie_consent',
      JSON.stringify({ version: 1, analytics: false, ads: false, updatedAt: new Date().toISOString() }),
    )
  })
  const page = await context.newPage()
  return { context, page }
}

// Keeps a handle on every microphone track a page opens, so a test can check it is released.
export async function trackMicrophone(context) {
  await context.addInitScript(() => {
    window.__micTracks = []
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints)
      window.__micTracks.push(...stream.getTracks())
      return stream
    }
  })
}

export const micIsLive = (page) => page.evaluate(() => window.__micTracks.some((track) => track.readyState === 'live'))
export const micIsReleased = (page) => page.evaluate(() => window.__micTracks.every((track) => track.readyState === 'ended'))

// Client-side navigation (no reload), so React unmounts the page the way a user leaving it would.
export async function navigateInApp(page, path) {
  await page.evaluate((target) => {
    window.history.pushState({}, '', target)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}
