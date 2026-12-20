const test = require('node:test')
const assert = require('node:assert/strict')
const { Wallet } = require('../src/models/Wallet')
const { Transaction } = require('../src/models/Transaction')
const { PayoutRequest } = require('../src/models/PayoutRequest')
const monetizationService = require('../src/services/monetizationService')

// Two concurrent payout requests must not both pass a read-then-write balance
// check: the balance guard and the deduction have to be one atomic update.

const USER_ID = '64b000000000000000000001'
const WALLET_ID = '64b000000000000000000002'
const VALID_IBAN = 'TR33 0006 1005 1978 6457 8413 26'

function stub(t, target, method, implementation) {
  const original = target[method]
  target[method] = implementation
  t.after(() => {
    target[method] = original
  })
}

// A tiny in-memory wallet that applies a filtered $inc the way MongoDB does.
function installWallet(t, startingBalance) {
  const state = { balance: startingBalance, pendingBalance: 0, updates: [] }

  stub(t, Wallet, 'findOne', async () => ({ _id: WALLET_ID, ...state }))
  stub(t, Wallet, 'create', async () => {
    throw new Error('wallet should already exist')
  })
  stub(t, Wallet, 'findOneAndUpdate', async (filter, update) => {
    state.updates.push({ filter, update })
    // Yield first so concurrent callers interleave like real requests.
    await new Promise((resolve) => setImmediate(resolve))
    if (state.balance < filter.balance.$gte) {
      return null
    }
    state.balance += update.$inc.balance
    state.pendingBalance += update.$inc.pendingBalance
    return { _id: WALLET_ID, currency: 'TRY', ...state }
  })
  stub(t, Wallet, 'updateOne', async (filter, update) => {
    state.balance += update.$inc.balance
    state.pendingBalance += update.$inc.pendingBalance
  })

  return state
}

test('concurrent payout requests cannot withdraw the same balance twice', async (t) => {
  const wallet = installWallet(t, 300)
  const created = []
  stub(t, PayoutRequest, 'create', async (doc) => {
    created.push(doc)
    return { _id: `payout-${created.length}`, ...doc }
  })
  stub(t, Transaction, 'create', async (doc) => doc)

  const results = await Promise.allSettled([
    monetizationService.requestPayout(USER_ID, { amount: 300, iban: VALID_IBAN, fullName: 'A B' }),
    monetizationService.requestPayout(USER_ID, { amount: 300, iban: VALID_IBAN, fullName: 'A B' }),
  ])

  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
  assert.match(results.find((result) => result.status === 'rejected').reason.message, /Yetersiz bakiye/)
  assert.equal(created.length, 1)
  assert.equal(wallet.balance, 0)
  assert.equal(wallet.pendingBalance, 300)
  assert.deepEqual(wallet.updates[0].filter, { user: USER_ID, balance: { $gte: 300 } })
})

test('a failed payout record refunds the deducted balance', async (t) => {
  const wallet = installWallet(t, 500)
  stub(t, PayoutRequest, 'create', async () => {
    throw new Error('database down')
  })

  await assert.rejects(
    monetizationService.requestPayout(USER_ID, { amount: 300, iban: VALID_IBAN, fullName: 'A B' }),
    /database down/,
  )
  assert.equal(wallet.balance, 500)
  assert.equal(wallet.pendingBalance, 0)
})

test('invalid payout input is rejected before the wallet is touched', async (t) => {
  const wallet = installWallet(t, 500)

  await assert.rejects(
    monetizationService.requestPayout(USER_ID, { amount: 'abc', iban: VALID_IBAN }),
    /Minimum/,
  )
  await assert.rejects(
    monetizationService.requestPayout(USER_ID, { amount: 300 }),
    /IBAN/,
  )
  assert.equal(wallet.updates.length, 0)
})
