const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const crypto = require('node:crypto')
const { initSocketServer } = require('../src/sockets')

// A WebSocket upgrade is not covered by CORS, and production auth cookies are
// SameSite=None: a foreign site must not be able to open a socket at all.

function attemptUpgrade(port, origin) {
  return new Promise((resolve, reject) => {
    const headers = {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': '13',
      'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
    }
    if (origin) {
      headers.Origin = origin
    }

    const request = http.request({
      host: '127.0.0.1',
      port,
      path: '/socket.io/?EIO=4&transport=websocket',
      headers,
    })

    request.on('upgrade', (response, socket) => {
      socket.destroy()
      resolve(response.statusCode)
    })
    request.on('response', (response) => {
      response.resume()
      resolve(response.statusCode)
    })
    request.on('error', reject)
    request.end()
  })
}

test('socket upgrades from foreign origins are refused, own and origin-less clients connect', async (t) => {
  const server = http.createServer()
  const io = initSocketServer(server)
  server.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => new Promise((resolve) => io.close(() => resolve())))

  const { port } = server.address()

  assert.notEqual(await attemptUpgrade(port, 'https://evil.example'), 101)
  assert.notEqual(await attemptUpgrade(port, 'https://nest-sc.com.evil.example'), 101)
  assert.equal(await attemptUpgrade(port, 'https://nest-sc.com'), 101)
  assert.equal(await attemptUpgrade(port, 'https://api.nest-sc.com'), 101)
  assert.equal(await attemptUpgrade(port, null), 101)
})
