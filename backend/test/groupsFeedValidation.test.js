const test = require('node:test')
const assert = require('node:assert/strict')
const { groupsFeedSchema } = require('../src/validators/groupValidators')

// The groups page asks for the feed of every group the user is in (the sidebar lists up to
// 30 joined and 30 managed groups), not just the first few.
const objectId = (n) => n.toString(16).padStart(24, '0')

test('the groups feed accepts all of a member\'s groups at once', () => {
  const groupIds = Array.from({ length: 60 }, (_, index) => objectId(index + 1))
  const parsed = groupsFeedSchema.safeParse({ body: { groupIds }, params: {}, query: { limit: '10', offset: '20' } })
  assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues))
  assert.equal(parsed.data.query.limit, 10)
  assert.equal(parsed.data.query.offset, 20)
})

test('the groups feed still rejects empty, oversized or malformed lists', () => {
  const tooMany = Array.from({ length: 101 }, (_, index) => objectId(index + 1))
  for (const groupIds of [[], tooMany, ['not-an-id']]) {
    assert.equal(groupsFeedSchema.safeParse({ body: { groupIds }, params: {}, query: {} }).success, false)
  }
})
