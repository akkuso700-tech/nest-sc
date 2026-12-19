import test from 'node:test'
import assert from 'node:assert/strict'
import {
  flattenHomeFeedPages,
  nextHomeFeedPage,
  removePostFromPages,
  updateHomeFeedPages,
} from '../src/lib/homeFeed.js'

test('the next page follows the cursor, else the offset, and stops at the end', () => {
  assert.deepEqual(nextHomeFeedPage({ pagination: { hasMore: true, nextCursor: 'c1', nextOffset: 12 } }), { cursor: 'c1' })
  assert.deepEqual(nextHomeFeedPage({ pagination: { hasMore: true, nextOffset: 0 } }), { offset: 0 })
  assert.equal(nextHomeFeedPage({ pagination: { hasMore: false, nextCursor: 'c1' } }), undefined)
  assert.equal(nextHomeFeedPage({ pagination: { hasMore: true } }), undefined)
  assert.equal(nextHomeFeedPage(undefined), undefined)
})

test('loaded pages read as one list without repeats', () => {
  const pages = [{ posts: [{ _id: '1' }, { _id: '2' }] }, { posts: [{ id: '2' }, { _id: '3' }] }]
  assert.deepEqual(flattenHomeFeedPages(pages).map((post) => post._id || post.id), ['1', '2', '3'])
  assert.deepEqual(flattenHomeFeedPages(undefined), [])
})

test('a new post goes on the first page; a hidden post leaves every page', () => {
  const data = { pageParams: [null, { offset: 12 }], pages: [{ posts: [{ _id: '1' }] }, { posts: [{ _id: '2' }] }] }
  const added = updateHomeFeedPages(data, (posts, index) => (index === 0 ? [{ _id: 'new' }, ...posts] : posts))
  assert.deepEqual(flattenHomeFeedPages(added.pages).map((post) => post._id), ['new', '1', '2'])
  assert.deepEqual(added.pageParams, data.pageParams)
  const removed = removePostFromPages(added, '2')
  assert.deepEqual(flattenHomeFeedPages(removed.pages).map((post) => post._id), ['new', '1'])
  assert.equal(updateHomeFeedPages(undefined, (posts) => posts), undefined)
})
