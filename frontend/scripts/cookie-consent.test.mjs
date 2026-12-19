import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const originalWindow = globalThis.window

const store = new Map()
const appliedConsents = []
const dispatchedEvents = []

globalThis.window = {
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  },
  __nestApplyConsent: (consent) => appliedConsents.push(consent),
  dispatchEvent: (event) => dispatchedEvents.push(event.type),
}

const consent = await import('../src/lib/cookieConsent.js')

test.after(() => {
  globalThis.window = originalWindow
})

test('index.html bootstrap uses the same storage key and version as cookieConsent.js', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, new RegExp(`consentStorageKey = '${consent.CONSENT_STORAGE_KEY}'`))
  assert.match(html, new RegExp(`consentVersion = ${consent.CONSENT_VERSION}\\b`))
})

test('index.html denies all Google consent types before any tag loads, and loads no ads', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const defaultsAt = html.indexOf("window.gtag('consent', 'default'")
  const analyticsAt = html.indexOf('googletagmanager.com/gtag/js')
  assert.ok(defaultsAt > 0 && defaultsAt < analyticsAt, 'consent defaults must precede the Analytics tag')
  for (const type of ['ad_storage', 'ad_user_data', 'ad_personalization', 'analytics_storage']) {
    assert.match(html, new RegExp(`${type}: 'denied'`))
  }
  // The site shows no ads: no ad tag, and a saved choice never grants an ad consent type.
  assert.doesNotMatch(html, /adsbygoogle|googlesyndication|ca-pub-/)
  const updateCall = html.slice(html.indexOf("window.gtag('consent', 'update'"))
  assert.doesNotMatch(updateCall.slice(0, updateCall.indexOf('})')), /ad_/)
})

test('there is no stored choice on a first visit', () => {
  store.clear()
  assert.equal(consent.readConsent(), null)
})

test('saving a choice stores it, applies it to the tags and notifies listeners', () => {
  store.clear()
  appliedConsents.length = 0
  dispatchedEvents.length = 0

  consent.saveConsent({ analytics: true, ads: true })

  const saved = consent.readConsent()
  assert.equal(saved.analytics, true)
  assert.equal('ads' in saved, false, 'no advertising choice is kept')
  assert.equal(saved.version, consent.CONSENT_VERSION)
  assert.equal(appliedConsents.length, 1)
  assert.equal(appliedConsents[0].analytics, true)
  assert.equal('ads' in appliedConsents[0], false)
  assert.deepEqual(dispatchedEvents, [consent.CONSENT_CHANGED_EVENT])
})

test('a choice saved under an older consent version asks again', () => {
  store.set(
    consent.CONSENT_STORAGE_KEY,
    JSON.stringify({ version: consent.CONSENT_VERSION - 1, analytics: true, ads: true }),
  )
  assert.equal(consent.readConsent(), null)
})

test('a corrupted stored value is treated as no choice', () => {
  store.set(consent.CONSENT_STORAGE_KEY, '{not json')
  assert.equal(consent.readConsent(), null)
})
