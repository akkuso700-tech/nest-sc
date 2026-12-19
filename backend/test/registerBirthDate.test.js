const test = require('node:test')
const assert = require('node:assert/strict')
const { User } = require('../src/models/User')
const { EmailVerificationToken } = require('../src/models/EmailVerificationToken')
const { register } = require('../src/controllers/authController')

// Regression: af548f3 dropped `birthDate` from User.create, so every email signup
// failed with "User validation failed: birthDate: Path `birthDate` is required."
test('register stores the submitted birth date on the new user', async (t) => {
  const stopAfterCreate = new Error('stop-after-create')
  let createdPayload = null

  t.mock.method(User, 'exists', async () => null)
  t.mock.method(EmailVerificationToken, 'findOne', () => ({
    sort: async () => ({ consumedAt: new Date() }),
  }))
  t.mock.method(User, 'create', async (payload) => {
    createdPayload = payload
    throw stopAfterCreate
  })

  const birthDate = new Date('1990-01-01T00:00:00.000Z')
  const req = {
    validated: {
      body: {
        firstName: 'Test',
        lastName: 'User',
        email: 'register-birthdate@example.test',
        password: 'a-long-test-password',
        birthDate,
        locale: 'tr',
      },
    },
    headers: {},
    ip: '127.0.0.1',
    socket: { remoteAddress: '127.0.0.1' },
  }

  // asyncHandler does not return its promise: wait for the error passed to next().
  const forwardedError = await new Promise((resolve) => {
    register(req, {}, resolve)
  })

  assert.equal(forwardedError, stopAfterCreate, 'User.create should be reached')
  assert.ok(createdPayload, 'User.create was called')
  assert.equal(createdPayload.birthDate?.toISOString(), birthDate.toISOString())
})
