const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const test = require('node:test')

const { createApp } = require('../src/app')
const { resolveSafeUploadExtension, uploadsRoot } = require('../src/middlewares/uploadMedia')
const { resolveRemoteFileName } = require('../src/services/mediaStorageService')

test('files sent to remote storage keep the server-chosen extension, not the client name', () => {
  assert.equal(
    resolveRemoteFileName({ path: '/u/posts/1-ab.jpg', originalname: 'evil.html' }),
    'evil.jpg',
  )
  assert.equal(
    resolveRemoteFileName({ path: '/u/posts/1-ab.mp4', originalname: 'clip.svg' }),
    'clip.mp4',
  )
  assert.equal(
    resolveRemoteFileName({ path: '/tmp/legacy-upload.html', originalname: 'x.html' }),
    'x.bin',
  )
  assert.equal(
    resolveRemoteFileName({ path: '/tmp/no-extension', originalname: 'photo.png' }),
    'photo.png',
  )
  assert.equal(
    resolveRemoteFileName({ path: '/tmp/out/index.m3u8', originalname: 'loop-hls.m3u8' }),
    'loop-hls.m3u8',
  )
})

// Uploads are served from the site's own origin, so a client-chosen ".html"
// extension on a file with image magic bytes would be stored XSS.

test('stored upload extensions come from the media type, never the client file name', () => {
  assert.equal(resolveSafeUploadExtension('image/jpeg'), '.jpg')
  assert.equal(resolveSafeUploadExtension('image/png'), '.png')
  assert.equal(resolveSafeUploadExtension('video/webm'), '.webm')
  assert.equal(resolveSafeUploadExtension('audio/webm;codecs=opus'), '.webm')
  assert.equal(resolveSafeUploadExtension('video/x-unknown'), '.mp4')
  assert.equal(resolveSafeUploadExtension('audio/x-unknown'), '.webm')
  assert.equal(resolveSafeUploadExtension('image/svg+xml'), '.jpg')
  assert.equal(resolveSafeUploadExtension(''), '.jpg')
})

test('the uploads route never lets a stored file render as a document', async (t) => {
  const directory = path.join(uploadsRoot, `security-test-${crypto.randomUUID().slice(0, 8)}`)
  fs.mkdirSync(directory, { recursive: true })
  fs.writeFileSync(path.join(directory, 'legacy.html'), '<script>alert(1)</script>')
  fs.writeFileSync(path.join(directory, 'photo.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))

  const app = createApp()
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  await new Promise((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${server.address().port}/uploads/${path.basename(directory)}`

  const htmlResponse = await fetch(`${base}/legacy.html`)
  await htmlResponse.arrayBuffer()
  assert.equal(htmlResponse.status, 200)
  assert.equal(htmlResponse.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(htmlResponse.headers.get('content-disposition'), 'attachment')
  assert.match(htmlResponse.headers.get('content-security-policy') || '', /sandbox/)

  const imageResponse = await fetch(`${base}/photo.jpg`)
  await imageResponse.arrayBuffer()
  assert.equal(imageResponse.status, 200)
  assert.equal(imageResponse.headers.get('content-disposition'), null)
  assert.equal(imageResponse.headers.get('x-content-type-options'), 'nosniff')
})
