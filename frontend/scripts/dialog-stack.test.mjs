import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  getOpenDialogCount,
  isTopDialog,
  lockBodyScroll,
  pushDialog,
} from '../src/lib/dialogStack.js'

const srcDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

function fakeDocument(initialOverflow = '') {
  return { body: { style: { overflow: initialOverflow } } }
}

test('nested scroll locks keep the page locked until the last dialog closes', () => {
  const doc = fakeDocument('auto')
  const releaseOuter = lockBodyScroll(doc)
  const releaseInner = lockBodyScroll(doc)
  assert.equal(doc.body.style.overflow, 'hidden')

  releaseOuter()
  assert.equal(doc.body.style.overflow, 'hidden', 'closing the outer dialog first must not unlock')

  releaseInner()
  assert.equal(doc.body.style.overflow, 'auto', 'original overflow is restored at the end')
})

test('releasing the same lock twice does not unlock another dialog', () => {
  const doc = fakeDocument('')
  const releaseFirst = lockBodyScroll(doc)
  const releaseSecond = lockBodyScroll(doc)
  releaseFirst()
  releaseFirst()
  assert.equal(doc.body.style.overflow, 'hidden')
  releaseSecond()
  assert.equal(doc.body.style.overflow, '')
})

test('only the most recently opened dialog is on top', () => {
  const outer = {}
  const inner = {}
  const removeOuter = pushDialog(outer)
  const removeInner = pushDialog(inner)
  assert.equal(getOpenDialogCount(), 2)
  assert.equal(isTopDialog(inner), true)
  assert.equal(isTopDialog(outer), false)

  removeInner()
  assert.equal(isTopDialog(outer), true)
  removeOuter()
  assert.equal(getOpenDialogCount(), 0)
  assert.equal(isTopDialog(outer), false)
})

function listSourceFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const fullPath = path.join(directory, name)
    if (statSync(fullPath).isDirectory()) return listSourceFiles(fullPath)
    return /\.(jsx?|tsx?)$/.test(name) ? [fullPath] : []
  })
}

test('user-facing code locks scrolling only through the shared dialog stack', () => {
  const offenders = listSourceFiles(srcDirectory)
    .filter((file) => !/[\\/]pages[\\/]Admin/.test(file))
    .filter((file) => !file.endsWith(path.join('lib', 'dialogStack.js')))
    .filter((file) => /document\.body\.style\.overflow\s*=/.test(readFileSync(file, 'utf8')))
    .map((file) => path.relative(srcDirectory, file))
  assert.deepEqual(offenders, [])
})
