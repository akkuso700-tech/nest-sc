import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createRequestTracker } from '../src/lib/requestTracker.js'

test('only the newest request is current', () => {
  const tracker = createRequestTracker()
  const first = tracker.begin()
  const second = tracker.begin()
  assert.equal(first(), false)
  assert.equal(second(), true)
})

test('invalidate drops requests in flight', () => {
  const tracker = createRequestTracker()
  const pending = tracker.begin()
  tracker.invalidate()
  assert.equal(pending(), false)
  assert.equal(tracker.begin()(), true)
})

test('a slow older answer cannot overwrite a newer one', async () => {
  const tracker = createRequestTracker()
  let shown = null
  const load = async (value, delayMs) => {
    const isCurrent = tracker.begin()
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    if (isCurrent()) shown = value
  }
  await Promise.all([load('old user', 30), load('new user', 5)])
  assert.equal(shown, 'new user')
})

test('MonetizationPage never invents data when loading fails', async () => {
  const page = await readFile(new URL('../src/pages/MonetizationPage.jsx', import.meta.url), 'utf8')
  assert.ok(page.includes('createRequestTracker('), 'uses the request tracker')
  assert.ok(!page.includes("status: 'not_enrolled'"), 'no made-up eligibility status on errors')
  assert.ok(!/catch[^{]*\{\s*\/\/ Fallback local update/.test(page), 'no made-up wallet balance on errors')
})
