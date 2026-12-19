import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appendIncomingMessage,
  appendSentMessage,
  markMessagesRead,
  removeMessage,
  setMessageReactions,
  updateMessageText,
} from '../src/features/messages/utils/messageListUpdates.js'

const base = () => ({
  isLoading: false,
  items: [
    { _id: 'm1', conversation: 'c1', sender: 'alice', text: 'hi', readAt: null },
    { id: 'm2', conversation: 'c1', sender: 'bob', text: 'hey', readAt: null },
  ],
})

test('an incoming message is appended once', () => {
  const message = { id: 'm3', conversationId: 'c1', sender: 'bob', recipient: 'alice', text: 'new', createdAt: 't' }
  const next = appendIncomingMessage(base(), message)
  assert.equal(next.items.length, 3)
  assert.deepEqual(next.items[2], {
    _id: 'm3', conversation: 'c1', sender: 'bob', recipient: 'alice', text: 'new',
    media: [], replyTo: null, createdAt: 't', readAt: undefined,
  })
  assert.equal(appendIncomingMessage(next, message), next, 'duplicate delivery is ignored')
  const state = base()
  assert.equal(appendIncomingMessage(state, { id: 'm2' }), state, 'matches on id as well as _id')
})

test('read receipts mark only the other side\'s messages', () => {
  const next = markMessagesRead(base(), { conversationId: 'c1', userId: 'bob', readAt: 'now' })
  assert.equal(next.items[0].readAt, 'now')
  assert.equal(next.items[1].readAt, null, "bob's own message is untouched")
  const other = markMessagesRead(base(), { conversationId: 'c2', userId: 'bob', readAt: 'now' })
  assert.ok(other.items.every((item) => item.readAt === null), 'other conversations are untouched')
})

test('edit, delete and reactions find messages by _id or id', () => {
  assert.equal(updateMessageText(base(), { messageId: 'm2', text: 'edited' }).items[1].text, 'edited')
  assert.deepEqual(removeMessage(base(), { messageId: 'm1' }).items.map((i) => i.id), ['m2'])
  const reacted = setMessageReactions(base(), { messageId: 'm1', reactions: [{ emoji: '👍' }] })
  assert.deepEqual(reacted.items[0].reactions, [{ emoji: '👍' }])
  assert.deepEqual(setMessageReactions(base(), { messageId: 'm1' }).items[0].reactions, [])
})

test('ObjectId-like ids compare by string value', () => {
  const oid = (value) => ({ toString: () => value })
  const state = { items: [{ _id: oid('m1'), conversation: oid('c1'), sender: oid('alice'), text: 'x' }] }
  assert.equal(updateMessageText(state, { messageId: 'm1', text: 'y' }).items[0].text, 'y')
  assert.equal(markMessagesRead(state, { conversationId: 'c1', userId: 'bob', readAt: 'r' }).items[0].readAt, 'r')
})

test('a sent message is not duplicated when its realtime echo came first', () => {
  const echoed = appendIncomingMessage(base(), { id: 'm3', conversationId: 'c1', sender: 'alice', text: 'yo' })
  const afterResponse = appendSentMessage(echoed, { _id: 'm3', conversation: 'c1', sender: 'alice', text: 'yo' })
  assert.equal(afterResponse, echoed)
  assert.equal(appendSentMessage(base(), { _id: 'm4', text: 'new' }).items.length, 3)
})
