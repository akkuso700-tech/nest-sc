const test = require('node:test')
const assert = require('node:assert/strict')
const { resolveClientIp } = require('../src/utils/clientIp')

// Rate limits (login, password reset, writes) are keyed by this IP, so a client
// must not be able to pick its own key with forged headers.

function request(remoteAddress, headers = {}) {
  return { socket: { remoteAddress }, headers, ip: remoteAddress }
}

test('a client connecting directly cannot forge its IP with headers', () => {
  const forged = request('203.0.113.9', {
    'x-forwarded-for': '1.2.3.4',
    'x-real-ip': '5.6.7.8',
    'cf-connecting-ip': '9.9.9.9',
  })
  assert.equal(resolveClientIp(forged, { trustProxy: true }), '203.0.113.9')
})

test('behind a local proxy the proxy-appended entry wins over forged ones', () => {
  const viaProxy = request('127.0.0.1', { 'x-forwarded-for': '1.2.3.4, 198.51.100.7' })
  assert.equal(resolveClientIp(viaProxy, { trustProxy: true }), '198.51.100.7')

  const viaTwoPrivateHops = request('::ffff:10.0.0.5', {
    'x-forwarded-for': '1.2.3.4, 198.51.100.7, 10.0.0.2',
  })
  assert.equal(resolveClientIp(viaTwoPrivateHops, { trustProxy: true }), '198.51.100.7')
})

test('a configured edge header is used, and only when configured', () => {
  const render = request('10.0.0.5', {
    'cf-connecting-ip': '198.51.100.7',
    'x-forwarded-for': '1.2.3.4, 172.70.1.1',
  })
  assert.equal(
    resolveClientIp(render, { trustProxy: true, clientIpHeader: 'cf-connecting-ip' }),
    '198.51.100.7',
  )
  assert.equal(resolveClientIp(render, { trustProxy: true }), '172.70.1.1')
})

test('without trust proxy headers are ignored entirely', () => {
  const req = request('127.0.0.1', { 'x-forwarded-for': '1.2.3.4' })
  assert.equal(resolveClientIp(req, { trustProxy: false }), '127.0.0.1')
})
