import assert from 'node:assert/strict'
import test from 'node:test'

const originalWindow = globalThis.window
const originalFetch = globalThis.fetch

function createStorage(initial = {}) {
  const store = new Map(Object.entries(initial))
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    keys: () => [...store.keys()],
  }
}

const storage = createStorage({
  nest_access_token: 'legacy-access',
  nest_access_token_exp: '9999999999999',
  nest_refresh_token: 'legacy-refresh',
  nest_has_session: '1',
})

globalThis.window = {
  location: {
    hostname: 'localhost',
    host: 'localhost',
    protocol: 'http:',
    origin: 'http://localhost',
  },
  localStorage: storage,
  setTimeout,
  clearTimeout,
}

// Query string gives this file its own module instance.
const apiClient = await import('../src/lib/apiClient.js?auth-token-storage')

test.after(() => {
  globalThis.window = originalWindow
  globalThis.fetch = originalFetch
})

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('tokens persisted by older builds are purged on load and not reused', () => {
  const keys = storage.keys()
  assert.ok(!keys.includes('nest_access_token'))
  assert.ok(!keys.includes('nest_access_token_exp'))
  assert.ok(!keys.includes('nest_refresh_token'))
  assert.ok(keys.includes('nest_has_session'), 'non-secret session marker is kept')
  assert.equal(apiClient.getAccessToken(), null)
})

test('a login response keeps the access token in memory only and drops the refresh token', async () => {
  globalThis.fetch = async () =>
    jsonResponse({ accessToken: 'fresh-access', refreshToken: 'fresh-refresh', expiresInMs: 60000 })

  await apiClient.apiRequest(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ identifier: 'x', password: 'y' }) },
    { skipRefreshRetry: true },
  )

  assert.equal(apiClient.getAccessToken(), 'fresh-access')
  const stored = storage.keys().map((key) => storage.getItem(key))
  assert.ok(!stored.includes('fresh-access'), 'access token must not reach localStorage')
  assert.ok(!stored.includes('fresh-refresh'), 'refresh token must not reach localStorage')
})

test('session refresh relies on the httpOnly cookie and sends no token in the body', async () => {
  let refreshRequest = null
  globalThis.fetch = async (url, options) => {
    refreshRequest = { url, options }
    return jsonResponse({ accessToken: 'rotated-access', refreshToken: 'rotated-refresh' })
  }

  await apiClient.refreshSession()

  assert.match(refreshRequest.url, /\/auth\/refresh$/)
  assert.equal(refreshRequest.options.credentials, 'include')
  assert.equal(refreshRequest.options.body, undefined)
  assert.equal(apiClient.getAccessToken(), 'rotated-access')
})

test('clearing auth tokens forgets the in-memory access token', () => {
  apiClient.clearAuthTokens()
  assert.equal(apiClient.getAccessToken(), null)
})
