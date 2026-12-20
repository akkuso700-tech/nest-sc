const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')
const {
  fetchLinkPreview,
  isBlockedAddress,
  isPrivateIpOrLocalhost,
  safeLookup,
} = require('../src/services/linkPreviewService')

// Link previews fetch user-supplied URLs from the server, so they must never
// reach loopback, private networks or the cloud metadata endpoint, whichever
// way the address is spelled, resolved or redirected to.

test('internal and reserved addresses are blocked in every spelling', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:a9fe:a9fe',
    '[::1]',
    'not-an-ip',
  ]) {
    assert.equal(isBlockedAddress(address), true, address)
  }

  for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111', '::ffff:8.8.8.8']) {
    assert.equal(isBlockedAddress(address), false, address)
  }
})

test('internal hostnames are blocked before any connection', () => {
  for (const hostname of ['localhost', 'LOCALHOST.', 'api.localhost', 'db.internal', '[::1]', '127.0.0.1']) {
    assert.equal(isPrivateIpOrLocalhost(hostname), true, hostname)
  }
  assert.equal(isPrivateIpOrLocalhost('example.com'), false)
})

test('a hostname that resolves to an internal address is refused at connect time', async () => {
  const error = await new Promise((resolve) => {
    safeLookup('localhost', {}, (lookupError) => resolve(lookupError))
  })
  assert.equal(error?.code, 'ERR_LINK_PREVIEW_BLOCKED_ADDRESS')
})

test('previews of internal URLs never send a request', async (t) => {
  let hits = 0
  const server = http.createServer((req, res) => {
    hits += 1
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end('<title>internal</title>')
  })
  server.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const { port } = server.address()

  for (const url of [
    `http://127.0.0.1:${port}/`,
    `http://localhost:${port}/`,
    `http://[::ffff:127.0.0.1]:${port}/`,
    `http://2130706433:${port}/`,
    `http://0x7f000001:${port}/`,
    `http://user:pass@example.com/`,
    'file:///etc/passwd',
  ]) {
    assert.equal(await fetchLinkPreview(url), null, url)
  }

  assert.equal(hits, 0)
})
