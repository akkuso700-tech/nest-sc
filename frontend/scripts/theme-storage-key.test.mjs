import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

// index.html applies the saved theme before React loads (to avoid a flash of the
// wrong theme); useThemeStore saves the user's choice. Both must use one key.
test('the pre-paint theme script reads the key the theme store writes', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const store = await readFile(new URL('../src/store/useThemeStore.ts', import.meta.url), 'utf8')

  const storeKey = store.match(/THEME_STORAGE_KEY\s*=\s*'([^']+)'/)?.[1]
  const htmlKeys = [...html.matchAll(/localStorage\.getItem\('([^']+)'\)/g)].map((match) => match[1])

  assert.ok(storeKey, 'theme store key not found')
  assert.deepEqual(htmlKeys, [storeKey])
})
