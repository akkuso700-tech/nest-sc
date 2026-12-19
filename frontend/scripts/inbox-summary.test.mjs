import assert from 'node:assert/strict'
import test from 'node:test'
import {
  markConversationReadInPayload,
  markNotificationsReadInPayload,
  removeConversationFromPayload,
  removeNotificationFromPayload,
  summarizeConversations,
  summarizeNotifications,
} from '../src/lib/inboxSummary.js'
import { bindQueryCacheToAuth } from '../src/lib/queryAuthSync.js'

const payload = {
  notifications: [
    { _id: 'a', type: 'like' },
    { _id: 'm', type: 'message' },
    { _id: 'b', type: 'comment', readAt: '2026-01-01' },
    { _id: 'c', entityKind: 'message' },
    { _id: 'd', type: 'follow' },
  ],
}

test('notification summary skips direct-message notifications', () => {
  const summary = summarizeNotifications(payload, 2)
  assert.deepEqual(summary.items.map((n) => n._id), ['a', 'b', 'd'])
  assert.equal(summary.unreadCount, 2)
  assert.deepEqual(summary.preview.map((n) => n._id), ['a', 'b'])
  assert.deepEqual(summarizeNotifications(undefined), { items: [], unreadCount: 0, preview: [] })
})

test('conversation summary adds up unread counts', () => {
  const summary = summarizeConversations({ conversations: [{ unreadCount: 2 }, {}, { unreadCount: '3' }] })
  assert.equal(summary.unreadCount, 5)
  assert.equal(summary.preview.length, 3)
})

test('marking read updates only unread matches and keeps unchanged payloads', () => {
  const one = markNotificationsReadInPayload(payload, ['a'], 'now')
  assert.equal(one.notifications[0].readAt, 'now')
  assert.equal(one.notifications[2].readAt, '2026-01-01')
  assert.equal(one.notifications[4].readAt, undefined)
  assert.equal(markNotificationsReadInPayload(payload, ['b'], 'now'), payload)

  const all = markNotificationsReadInPayload(payload, 'all', 'now')
  assert.equal(summarizeNotifications(all).unreadCount, 0)
  assert.equal(all.notifications[2].readAt, '2026-01-01')
})

test('removing a notification', () => {
  assert.deepEqual(removeNotificationFromPayload(payload, 'a').notifications.map((n) => n._id), ['m', 'b', 'c', 'd'])
  assert.equal(removeNotificationFromPayload(payload, 'zzz'), payload)
})

function fakeStore(state) {
  const listeners = new Set()
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      state = { ...state, ...next }
      listeners.forEach((listener) => listener(state))
    },
  }
}

test('the query cache is cleared when the signed-in user changes', () => {
  const store = fakeStore({ user: { id: 'u1' }, status: 'authenticated' })
  let clears = 0
  const unsubscribe = bindQueryCacheToAuth(store, { clear: () => { clears += 1 } })

  store.set({ user: { id: 'u1', bio: 'updated' } }) // same user, profile refresh
  store.set({ status: 'loading' })
  assert.equal(clears, 0)

  store.set({ user: null, status: 'guest' }) // sign-out or expired session
  assert.equal(clears, 1)
  store.set({ user: { _id: 'u2' } }) // someone else signs in
  assert.equal(clears, 2)

  unsubscribe()
  store.set({ user: { id: 'u3' } })
  assert.equal(clears, 2)
})

test('conversation cache updates', () => {
  const conversations = { conversations: [{ id: 'x', unreadCount: 2 }, { id: 'y', unreadCount: 0 }] }
  const read = markConversationReadInPayload(conversations, 'x')
  assert.equal(summarizeConversations(read).unreadCount, 0)
  assert.equal(markConversationReadInPayload(conversations, 'y'), conversations)
  assert.equal(markConversationReadInPayload(undefined, 'x'), undefined)

  const removed = removeConversationFromPayload(conversations, 'x')
  assert.deepEqual(removed.conversations.map((c) => c.id), ['y'])
  assert.equal(removeConversationFromPayload(conversations, 'zzz'), conversations)
})
