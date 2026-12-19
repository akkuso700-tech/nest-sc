import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatVoiceDuration,
  pickRecordingMimeType,
  voiceFileExtension,
} from '../src/hooks/useVoiceRecorder.js'

test('picks the first supported recording format', () => {
  const only = (supported) => ({ isTypeSupported: (type) => supported.includes(type) })
  assert.equal(pickRecordingMimeType(only(['audio/webm;codecs=opus', 'audio/mp4'])), 'audio/webm;codecs=opus')
  assert.equal(pickRecordingMimeType(only(['audio/mp4'])), 'audio/mp4')
  assert.equal(pickRecordingMimeType(only([])), '')
})

test('file extension follows the recorded format', () => {
  assert.equal(voiceFileExtension('audio/mp4'), 'm4a')
  assert.equal(voiceFileExtension('audio/ogg;codecs=opus'), 'ogg')
  assert.equal(voiceFileExtension('audio/webm;codecs=opus'), 'webm')
})

test('duration is shown as mm:ss', () => {
  assert.equal(formatVoiceDuration(0), '00:00')
  assert.equal(formatVoiceDuration(9), '00:09')
  assert.equal(formatVoiceDuration(75), '01:15')
})

test('MessagesPage leaves microphone handling to useVoiceRecorder', async () => {
  const { readFile } = await import('node:fs/promises')
  const page = await readFile(new URL('../src/pages/MessagesPage.jsx', import.meta.url), 'utf8')
  assert.ok(page.includes('useVoiceRecorder('), 'MessagesPage uses the hook')
  assert.ok(!page.includes('getUserMedia'), 'no direct microphone access in MessagesPage')
})
