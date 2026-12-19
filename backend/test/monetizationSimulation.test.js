const test = require('node:test')
const assert = require('node:assert/strict')
const { env } = require('../src/config/env')
const monetizationService = require('../src/services/monetizationService')
const monetizationController = require('../src/controllers/monetizationController')

// The "add sample earning" endpoint credits the caller's real wallet. It must not be
// reachable in production unless explicitly enabled, and it must only accept small,
// positive demo amounts.

function withSimulation(enabled, t) {
  const previous = env.monetizationSimulationEnabled
  env.monetizationSimulationEnabled = enabled
  t.after(() => {
    env.monetizationSimulationEnabled = previous
  })
}

function call(handler, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      status(code) {
        this.statusCode = code
        return this
      },
      json(body) {
        resolve({ status: this.statusCode, body })
      },
    }
    handler(req, res, (error) => resolve({ error }))
  })
}

const request = (body) => ({ user: { _id: 'user-1' }, body })

function simulationFlagFor(extraEnv) {
  // Load the config in a separate process, the way the server starts, with dummy secrets.
  const { execFileSync } = require('node:child_process')
  const secret = 'x'.repeat(64)
  const output = execFileSync(
    process.execPath,
    ['-e', "process.stdout.write(String(require('./src/config/env').env.monetizationSimulationEnabled))"],
    {
      cwd: require('node:path').resolve(__dirname, '..'),
      env: {
        PATH: process.env.PATH,
        SYSTEMROOT: process.env.SYSTEMROOT,
        DOTENV_CONFIG_PATH: 'nonexistent.env',
        JWT_ACCESS_SECRET: secret,
        JWT_REFRESH_SECRET: secret + 'r',
        JWT_PASSWORD_RESET_SECRET: secret + 'p',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/unused',
        CLIENT_URL: 'https://example.test',
        ...extraEnv,
      },
      encoding: 'utf8',
    },
  )
  return output.trim().split('\n').pop()
}

test('simulation is off by default in production and can be switched on explicitly', () => {
  assert.equal(simulationFlagFor({ NODE_ENV: 'production' }), 'false')
  assert.equal(simulationFlagFor({ NODE_ENV: 'production', MONETIZATION_SIMULATION_ENABLED: 'true' }), 'true')
  assert.equal(simulationFlagFor({ NODE_ENV: 'development' }), 'true')
})

test('a disabled simulation is a 404 and never touches the wallet', async (t) => {
  withSimulation(false, t)
  const credit = t.mock.method(monetizationService, 'simulateEarning', async () => ({}))
  const { error } = await call(monetizationController.simulate, request({ amount: 150 }))
  assert.equal(error?.statusCode, 404)
  assert.equal(credit.mock.callCount(), 0)
})

test('only small positive amounts and known earning types are accepted', async (t) => {
  withSimulation(true, t)
  const credit = t.mock.method(monetizationService, 'simulateEarning', async () => ({ balance: 150 }))
  for (const amount of [0, -50, 1001, 1e9, 'abc', Number.NaN]) {
    const { error } = await call(monetizationController.simulate, request({ amount }))
    assert.equal(error?.statusCode, 400, `amount ${amount} should be rejected`)
  }
  const badType = await call(monetizationController.simulate, request({ amount: 10, type: 'payout_withdrawal' }))
  assert.equal(badType.error?.statusCode, 400)
  assert.equal(credit.mock.callCount(), 0)

  const ok = await call(monetizationController.simulate, request({ amount: 150, type: 'loop_reward' }))
  assert.equal(ok.status, 200)
  assert.deepEqual(credit.mock.calls[0].arguments, ['user-1', { type: 'loop_reward', amount: 150 }])
})

test('the dashboard tells the client whether simulation is available', async (t) => {
  t.mock.method(monetizationService, 'getCreatorDashboard', async () => ({ wallet: { balance: 0 } }))
  withSimulation(false, t)
  const off = await call(monetizationController.getDashboard, request({}))
  assert.equal(off.body.data.simulationEnabled, false)
  env.monetizationSimulationEnabled = true
  const on = await call(monetizationController.getDashboard, request({}))
  assert.equal(on.body.data.simulationEnabled, true)
})
