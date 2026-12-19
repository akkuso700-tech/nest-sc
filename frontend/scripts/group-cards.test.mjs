import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appendUniquePosts,
  buildGroupFeedRequest,
  cacheFieldSetter,
  mapGroupsSidebar,
} from '../src/lib/groupCards.js'

test('sidebar payload becomes cards and drops incomplete suggestions', () => {
  const sidebar = mapGroupsSidebar({
    managed: [{ id: 'm', slug: 'm', name: 'Mine', stats: { memberCount: 3 } }],
    suggested: [{ id: 's', slug: 's', name: 'Sug', privacy: 'private' }, { id: 'x', name: 'No slug' }],
  })
  assert.equal(sidebar.managed[0].members, '3 uye')
  assert.equal(sidebar.managed[0].avatar, 'MI')
  assert.deepEqual(sidebar.joined, [])
  assert.deepEqual(sidebar.suggested.map((g) => g.id), ['s'])
  assert.equal(sidebar.suggested[0].privacy, 'private')
})

function fakeClient() {
  const store = new Map()
  return {
    store,
    setQueryData(key, update) {
      const id = JSON.stringify(key)
      store.set(id, update(store.get(id)))
    },
  }
}

test('field setter writes only its own cache entry, with values or updaters', () => {
  const client = fakeClient()
  const setFirst = cacheFieldSetter(client, ['groups', 'posts', 'g1'], 'posts', [])
  const setSecond = cacheFieldSetter(client, ['groups', 'posts', 'g2'], 'posts', [])
  setFirst([{ id: 1 }])
  setFirst((current) => [{ id: 0 }, ...current])
  setSecond((current) => [...current, { id: 9 }])
  assert.deepEqual(client.store.get(JSON.stringify(['groups', 'posts', 'g1'])).posts.map((p) => p.id), [0, 1])
  assert.deepEqual(client.store.get(JSON.stringify(['groups', 'posts', 'g2'])).posts.map((p) => p.id), [9])
})

test('the feed request covers every group, once, with consistent pages', () => {
  const groups = ['a', 'b', 'c', 'a', '', 'd'].map((id) => ({ id }))
  assert.deepEqual(buildGroupFeedRequest(groups, 1), { groupIds: ['a', 'b', 'c', 'd'], limit: 10, offset: 0 })
  assert.deepEqual(buildGroupFeedRequest(groups, 3), { groupIds: ['a', 'b', 'c', 'd'], limit: 10, offset: 20 })
  assert.equal(buildGroupFeedRequest([], 1), null)
  const many = Array.from({ length: 150 }, (_, index) => ({ id: String(index) }))
  assert.equal(buildGroupFeedRequest(many, 1).groupIds.length, 100)
})

test('loading more never repeats a post', () => {
  const merged = appendUniquePosts([{ _id: '1' }, { _id: '2' }], [{ _id: '2' }, { id: '3' }])
  assert.deepEqual(merged.map((post) => post._id || post.id), ['1', '2', '3'])
})
