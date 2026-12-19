import { useCallback, useEffect, useRef, useState } from 'react'

const PREFERRED_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']

export function pickRecordingMimeType(Recorder = globalThis.MediaRecorder) {
  if (typeof Recorder === 'undefined' || !Recorder) {
    return PREFERRED_MIME_TYPES[0]
  }
  if (!Recorder.isTypeSupported) {
    return ''
  }
  return PREFERRED_MIME_TYPES.find((type) => Recorder.isTypeSupported(type)) || ''
}

export function voiceFileExtension(mimeType) {
  if (mimeType.includes('mp4')) return 'm4a'
  if (mimeType.includes('ogg')) return 'ogg'
  return 'webm'
}

export function formatVoiceDuration(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`
}

/**
 * Microphone recording for voice messages.
 *
 * onRecorded(file, durationSeconds) runs when a recording is stopped with shouldSend.
 * onError(reason) runs with 'unsupported' or 'permission-denied'.
 * A recording still running when the component unmounts is cancelled, so the
 * microphone does not stay on after leaving the page.
 */
export function useVoiceRecorder({ onRecorded, onError } = {}) {
  const [isRecording, setIsRecording] = useState(false)
  const [duration, setDuration] = useState(0)
  const mediaRecorderRef = useRef(null)
  const audioStreamRef = useRef(null)
  const audioChunksRef = useRef([])
  const timerRef = useRef(null)
  const startedAtRef = useRef(0)
  const onRecordedRef = useRef(onRecorded)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onRecordedRef.current = onRecorded
    onErrorRef.current = onError
  })

  const releaseStream = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop())
      audioStreamRef.current = null
    }
  }, [])

  const cancel = useCallback(() => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    releaseStream()
    audioChunksRef.current = []
    setIsRecording(false)
    setDuration(0)
  }, [releaseStream])

  useEffect(() => cancel, [cancel])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onErrorRef.current?.('unsupported')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioStreamRef.current = stream

      const mimeType = pickRecordingMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {})
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.start(200)
      startedAtRef.current = Date.now()
      setIsRecording(true)
      setDuration(0)

      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startedAtRef.current) / 1000))
      }, 1000)
    } catch (error) {
      console.error('Microphone error:', error)
      releaseStream()
      onErrorRef.current?.('permission-denied')
    }
  }, [releaseStream])

  const stop = useCallback(
    (shouldSend = true) => {
      const recorder = mediaRecorderRef.current
      if (!recorder || recorder.state === 'inactive') {
        releaseStream()
        setIsRecording(false)
        return
      }

      const recordedSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      releaseStream()

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm'
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType })
        audioChunksRef.current = []
        setIsRecording(false)
        setDuration(0)

        if (shouldSend && audioBlob.size > 0) {
          const file = new File([audioBlob], `voice-note-${Date.now()}.${voiceFileExtension(mimeType)}`, {
            type: mimeType,
            lastModified: Date.now(),
          })
          await onRecordedRef.current?.(file, recordedSeconds)
        }
      }

      recorder.stop()
    },
    [releaseStream],
  )

  return { isRecording, duration, start, stop, cancel }
}
