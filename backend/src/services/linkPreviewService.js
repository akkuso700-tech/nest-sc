const dns = require('dns')
const http = require('http')
const https = require('https')
const net = require('net')

const URL_REGEX = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/gi

// Simple in-memory cache with 1 hour TTL, capped so it cannot grow without bound
const previewCache = new Map()
const CACHE_TTL_MS = 60 * 60 * 1000
const CACHE_MAX_ENTRIES = 1000
const FETCH_TIMEOUT_MS = 3500
const MAX_REDIRECTS = 3
const MAX_HTML_BYTES = 256 * 1024

// Every address a link preview may never reach: loopback, private networks,
// link-local (cloud metadata), CGNAT, multicast and other reserved ranges.
const blockedAddresses = new net.BlockList()
;[
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
].forEach(([address, prefix]) => blockedAddresses.addSubnet(address, prefix, 'ipv4'))
;[
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
].forEach(([address, prefix]) => blockedAddresses.addSubnet(address, prefix, 'ipv6'))

function extractUrlsFromText(text = '') {
  if (!text || typeof text !== 'string') return []
  const matches = text.match(URL_REGEX) || []
  return Array.from(new Set(matches))
}

function isBlockedAddress(address) {
  const rawAddress = String(address || '').trim().replace(/^\[|\]$/g, '')
  const family = net.isIP(rawAddress)

  if (!family) {
    return true
  }

  if (family === 6) {
    // IPv4-mapped / compatible IPv6 (::ffff:127.0.0.1) must be judged as IPv4.
    const mappedIpv4 = rawAddress.match(/^::(?:ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i)
    if (mappedIpv4) {
      return blockedAddresses.check(mappedIpv4[1], 'ipv4')
    }

    const mappedHex = rawAddress.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i)
    if (mappedHex) {
      const high = parseInt(mappedHex[1], 16)
      const low = parseInt(mappedHex[2], 16)
      return blockedAddresses.check(
        `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`,
        'ipv4',
      )
    }

    return blockedAddresses.check(rawAddress, 'ipv6')
  }

  return blockedAddresses.check(rawAddress, 'ipv4')
}

function isPrivateIpOrLocalhost(hostname) {
  if (!hostname) return true
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '')

  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.lan')
  ) {
    return true
  }

  if (net.isIP(lower)) {
    return isBlockedAddress(lower)
  }

  return false
}

// Used as the socket `lookup`, so the address checked is the address actually
// connected to: a hostname that resolves (or re-resolves) to an internal IP is
// refused at connect time, which also defeats DNS rebinding.
function safeLookup(hostname, options, callback) {
  const lookupOptions = typeof options === 'object' && options ? options : {}

  dns.lookup(hostname, { ...lookupOptions, all: true }, (error, addresses) => {
    if (error) {
      callback(error)
      return
    }

    const resolved = Array.isArray(addresses) ? addresses : []
    if (!resolved.length || resolved.some((entry) => isBlockedAddress(entry.address))) {
      const blockedError = new Error(`Refusing to connect to a non-public address for ${hostname}.`)
      blockedError.code = 'ERR_LINK_PREVIEW_BLOCKED_ADDRESS'
      callback(blockedError)
      return
    }

    if (lookupOptions.all) {
      callback(null, resolved)
      return
    }

    callback(null, resolved[0].address, resolved[0].family)
  })
}

function isAllowedPreviewUrl(url) {
  return (
    url instanceof URL &&
    ['http:', 'https:'].includes(url.protocol) &&
    !url.username &&
    !url.password &&
    !isPrivateIpOrLocalhost(url.hostname)
  )
}

function requestOnce(url, signal) {
  const client = url.protocol === 'https:' ? https : http

  return new Promise((resolve, reject) => {
    const request = client.request(
      url,
      {
        method: 'GET',
        lookup: safeLookup,
        signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 NestSocial/1.0',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9,tr;q=0.8',
          'Accept-Encoding': 'identity',
        },
      },
      resolve,
    )

    request.on('error', reject)
    request.end()
  })
}

function readLimitedBody(response, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let totalBytes = 0

    response.on('data', (chunk) => {
      chunks.push(chunk)
      totalBytes += chunk.length
      if (totalBytes >= maxBytes) {
        response.destroy()
        resolve(Buffer.concat(chunks).subarray(0, maxBytes))
      }
    })
    response.on('end', () => resolve(Buffer.concat(chunks)))
    response.on('close', () => resolve(Buffer.concat(chunks)))
    response.on('error', reject)
  })
}

// Follows redirects by hand so every hop is re-validated, then returns the
// first 256 KB of an HTML document, or null.
async function fetchPreviewHtml(startUrl, signal) {
  let currentUrl = startUrl

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedPreviewUrl(currentUrl)) {
      return null
    }

    const response = await requestOnce(currentUrl, signal)
    const statusCode = Number(response.statusCode || 0)

    if (statusCode >= 300 && statusCode < 400 && response.headers.location) {
      response.resume()
      try {
        currentUrl = new URL(response.headers.location, currentUrl)
      } catch {
        return null
      }
      continue
    }

    if (statusCode < 200 || statusCode >= 300) {
      response.resume()
      return null
    }

    const contentType = String(response.headers['content-type'] || '').toLowerCase()
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      response.destroy()
      return null
    }

    const buffer = await readLimitedBody(response, MAX_HTML_BYTES)
    return { finalUrl: currentUrl.toString(), html: buffer.toString('utf-8') }
  }

  return null
}

function rememberPreview(key, data) {
  previewCache.delete(key)
  previewCache.set(key, { data, timestamp: Date.now() })

  while (previewCache.size > CACHE_MAX_ENTRIES) {
    previewCache.delete(previewCache.keys().next().value)
  }
}

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .trim()
}

function extractMetaContent(html, propertyOrName) {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${propertyOrName}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${propertyOrName}["']`, 'i'),
  ]

  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match && match[1]) {
      return decodeHtmlEntities(match[1])
    }
  }

  return ''
}

function resolveAbsoluteUrl(relativeUrl, baseUrl) {
  if (!relativeUrl) return ''
  try {
    return new URL(relativeUrl, baseUrl).toString()
  } catch {
    return relativeUrl
  }
}

async function fetchLinkPreview(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null

  let parsedUrl
  try {
    parsedUrl = new URL(rawUrl.trim())
  } catch {
    return null
  }

  if (!isAllowedPreviewUrl(parsedUrl)) {
    return null
  }

  const normalizedUrl = parsedUrl.toString()
  const cached = previewCache.get(normalizedUrl)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const fetched = await fetchPreviewHtml(parsedUrl, controller.signal)

    clearTimeout(timeoutId)

    if (!fetched) {
      return null
    }

    const { html, finalUrl } = fetched

    // 1. Title
    let title =
      extractMetaContent(html, 'og:title') ||
      extractMetaContent(html, 'twitter:title')
    if (!title) {
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
      if (titleMatch && titleMatch[1]) {
        title = decodeHtmlEntities(titleMatch[1])
      }
    }

    // 2. Description
    const description =
      extractMetaContent(html, 'og:description') ||
      extractMetaContent(html, 'twitter:description') ||
      extractMetaContent(html, 'description')

    // 3. Image
    let rawImage =
      extractMetaContent(html, 'og:image:secure_url') ||
      extractMetaContent(html, 'og:image') ||
      extractMetaContent(html, 'twitter:image:src') ||
      extractMetaContent(html, 'twitter:image')

    const image = rawImage ? resolveAbsoluteUrl(rawImage, finalUrl) : ''

    // 4. Site Name
    let siteName =
      extractMetaContent(html, 'og:site_name') ||
      extractMetaContent(html, 'twitter:site') ||
      ''

    const domain = parsedUrl.hostname.replace(/^www\./i, '')
    if (!siteName) {
      siteName = domain
    }

    // 5. Favicon
    let rawFavicon = ''
    const faviconMatch =
      html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i) ||
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i)
    if (faviconMatch && faviconMatch[1]) {
      rawFavicon = faviconMatch[1]
    }

    const favicon = rawFavicon
      ? resolveAbsoluteUrl(rawFavicon, finalUrl)
      : `https://${parsedUrl.hostname}/favicon.ico`

    if (!title && !description && !image) {
      return null
    }

    const previewData = {
      url: normalizedUrl,
      title: title ? title.slice(0, 300) : domain,
      description: description ? description.slice(0, 600) : '',
      image,
      siteName: siteName.slice(0, 100),
      domain,
      favicon,
    }

    rememberPreview(normalizedUrl, previewData)

    return previewData
  } catch {
    clearTimeout(timeoutId)
    return null
  }
}

module.exports = {
  extractUrlsFromText,
  fetchLinkPreview,
  isBlockedAddress,
  isPrivateIpOrLocalhost,
  safeLookup,
  fetchPreviewHtml,
}
