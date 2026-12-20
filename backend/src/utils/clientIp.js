const net = require('net')

// Addresses a reverse proxy in front of the app can have (same machine or a
// private network). Only hops from these addresses are allowed to tell us who
// the client is; anything a client sends itself is ignored.
const privateProxyAddresses = new net.BlockList()
;[
  ['127.0.0.0', 8],
  ['10.0.0.0', 8],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
  ['169.254.0.0', 16],
  ['100.64.0.0', 10],
].forEach(([address, prefix]) => privateProxyAddresses.addSubnet(address, prefix, 'ipv4'))
;[
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
].forEach(([address, prefix]) => privateProxyAddresses.addSubnet(address, prefix, 'ipv6'))

function normalizeAddress(address) {
  const rawAddress = String(address || '').trim().replace(/^\[|\]$/g, '')
  const mappedIpv4 = rawAddress.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)
  return mappedIpv4 ? mappedIpv4[1] : rawAddress
}

function isPrivateProxyAddress(address) {
  const normalized = normalizeAddress(address)
  const family = net.isIP(normalized)

  if (!family) {
    return false
  }

  return privateProxyAddresses.check(normalized, family === 6 ? 'ipv6' : 'ipv4')
}

/**
 * Resolves the client IP used for rate limiting.
 *
 * - `clientIpHeader` (e.g. "cf-connecting-ip" on Render, which sits behind
 *   Cloudflare) is trusted only when explicitly configured, because the edge
 *   overwrites it there; elsewhere a client could set it to any value.
 * - Otherwise X-Forwarded-For is walked from the right, and an entry is only
 *   accepted while the hop that reported it is a private proxy. A client that
 *   connects directly, or forges entries on the left, cannot change its key.
 */
function resolveClientIp(req, { trustProxy = false, clientIpHeader = '' } = {}) {
  const socketAddress = normalizeAddress(req?.socket?.remoteAddress || '')

  if (!trustProxy) {
    return normalizeAddress(req?.ip) || socketAddress || 'unknown'
  }

  if (clientIpHeader) {
    const headerValue = normalizeAddress(
      String(req?.headers?.[clientIpHeader.toLowerCase()] || '').split(',')[0],
    )
    if (net.isIP(headerValue)) {
      return headerValue
    }
  }

  const forwardedChain = String(req?.headers?.['x-forwarded-for'] || '')
    .split(',')
    .map((entry) => normalizeAddress(entry))
    .filter((entry) => net.isIP(entry))

  let candidate = socketAddress
  for (let index = forwardedChain.length - 1; index >= 0; index -= 1) {
    if (!isPrivateProxyAddress(candidate)) {
      break
    }
    candidate = forwardedChain[index]
  }

  return candidate || normalizeAddress(req?.ip) || 'unknown'
}

module.exports = { resolveClientIp, isPrivateProxyAddress }
