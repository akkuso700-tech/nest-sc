import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyOptimisticToggle,
  formatCompactCount,
} from '../src/features/posts/actions/postActionModel.js'

test('formatCompactCount hides empty and zero counts', () => {
  assert.equal(formatCompactCount(0, 'tr'), '')
  assert.equal(formatCompactCount(undefined, 'tr'), '')
  assert.equal(formatCompactCount(Number.NaN, 'tr'), '')
  assert.equal(formatCompactCount(-3, 'tr'), '')
})

test('formatCompactCount abbreviates per language', () => {
  assert.equal(formatCompactCount(8, 'tr'), '8')
  assert.equal(formatCompactCount(12345, 'en'), '12.3K')
  assert.equal(formatCompactCount(12345, 'tr'), '12,3\u00a0B')
})

test('applyOptimisticToggle likes and unlikes without mutating', () => {
  const post = { likedByViewer: false, stats: { likes: 8 } }
  const liked = applyOptimisticToggle(post, 'like')
  assert.deepEqual([liked.likedByViewer, liked.stats.likes], [true, 9])
  assert.deepEqual([post.likedByViewer, post.stats.likes], [false, 8])
  const unliked = applyOptimisticToggle(liked, 'like')
  assert.deepEqual([unliked.likedByViewer, unliked.stats.likes], [false, 8])
})

test('applyOptimisticToggle never goes below zero', () => {
  const post = applyOptimisticToggle({ savedByViewer: true, stats: {} }, 'save')
  assert.equal(post.savedByViewer, false)
  assert.equal(post.stats.saves, 0)
})

test('applyOptimisticToggle also updates a top-level count when the post has one', () => {
  const post = applyOptimisticToggle({ likedByViewer: false, likes: 4, stats: { likes: 4 } }, 'like')
  assert.equal(post.likes, 5)
  assert.equal(post.stats.likes, 5)
  const withoutTopLevel = applyOptimisticToggle({ likedByViewer: false, stats: { likes: 4 } }, 'like')
  assert.equal('likes' in withoutTopLevel, false)
})
