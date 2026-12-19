import assert from 'node:assert/strict'
import test from 'node:test'
import { resources } from '../src/i18n/resources.js'

function flattenKeys(value, prefix = '') {
  return Object.entries(value).flatMap(([key, child]) =>
    child && typeof child === 'object' && !Array.isArray(child)
      ? flattenKeys(child, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  )
}

const englishKeys = flattenKeys(resources.en.translation)

for (const lang of ['tr', 'de', 'es']) {
  test(`every English translation key also exists in "${lang}"`, () => {
    const keys = new Set(flattenKeys(resources[lang].translation))
    const missing = englishKeys.filter((key) => !keys.has(key))
    assert.deepEqual(missing, [], `${lang} is missing ${missing.length} key(s)`)
  })
}

test('no language still uses the old "My Social 1" brand name', () => {
  for (const [lang, bundle] of Object.entries(resources)) {
    assert.ok(!JSON.stringify(bundle).includes('My Social 1'), `${lang} mentions "My Social 1"`)
  }
})
