import { useCallback, useEffect, useRef, useState } from 'react'

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }]

/**
 * One-to-one anonymous voice call over WebRTC, signalled through the lounge socket.
 *
 * callState: 'idle' | 'calling' | 'incoming' | 'connected'
 * The socket listeners live in the page; it forwards anon:incoming_call, anon:call_answered,
 * anon:call_ice_candidate and anon:call_ended to the matching handle* functions, which are
 * stable across renders.
 * Leaving the page during a call ends it: the partner is told and the microphone and the
 * peer connection are released.
 */
export function useAnonymousCall({ socketRef, onError }) {
  const [callState, setCallState] = useState('idle')
  const [callInfo, setCallInfo] = useState(null)
  const [isMuted, setIsMuted] = useState(false)
  const [duration, setDuration] = useState(0)
  const peerConnectionRef = useRef(null)
  const localStreamRef = useRef(null)
  const remoteAudioRef = useRef(null)
  const timerRef = useRef(null)
  const callStateRef = useRef(callState)
  const callInfoRef = useRef(callInfo)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    callStateRef.current = callState
    callInfoRef.current = callInfo
    onErrorRef.current = onError
  })

  const releaseMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close()
      peerConnectionRef.current = null
    }
  }, [])

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    setDuration(0)
    timerRef.current = setInterval(() => setDuration((seconds) => seconds + 1), 1000)
  }, [])

  const resetCall = useCallback(() => {
    releaseMedia()
    setCallState('idle')
    setCallInfo(null)
    setDuration(0)
    setIsMuted(false)
  }, [releaseMedia])

  useEffect(
    () => () => {
      const sessionId = callInfoRef.current?.sessionId
      if (sessionId && callStateRef.current !== 'idle') {
        socketRef.current?.emit('anon:call_end', { sessionId, reason: 'hangup' })
      }
      releaseMedia()
    },
    [releaseMedia, socketRef],
  )

  async function openPeerConnection(sessionId) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    localStreamRef.current = stream

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    peerConnectionRef.current = pc
    stream.getTracks().forEach((track) => pc.addTrack(track, stream))

    pc.ontrack = (event) => {
      if (remoteAudioRef.current && event.streams[0]) {
        remoteAudioRef.current.srcObject = event.streams[0]
      }
    }
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('anon:call_ice_candidate', { sessionId, candidate: event.candidate })
      }
    }
    return pc
  }

  async function startCall(session) {
    if (!session || callState !== 'idle') return

    try {
      const pc = await openPeerConnection(session.sessionId)
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)

      setCallInfo({
        sessionId: session.sessionId,
        partnerAlias: session.partner?.alias,
        partnerAvatar: session.partner?.avatarKey,
      })
      setCallState('calling')
      socketRef.current?.emit('anon:call_start', { sessionId: session.sessionId, offer })
    } catch (err) {
      console.error('startAnonymousCall error:', err)
      onErrorRef.current?.('start', err)
      releaseMedia()
    }
  }

  async function acceptCall() {
    if (!callInfo || !callInfo.offer) return

    try {
      const pc = await openPeerConnection(callInfo.sessionId)
      await pc.setRemoteDescription(new RTCSessionDescription(callInfo.offer))
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)

      socketRef.current?.emit('anon:call_answer', { sessionId: callInfo.sessionId, answer })
      setCallState('connected')
      startTimer()
    } catch (err) {
      console.error('acceptAnonymousCall error:', err)
      onErrorRef.current?.('accept', err)
      endCall(true)
    }
  }

  function rejectCall() {
    if (callInfo?.sessionId) {
      socketRef.current?.emit('anon:call_end', { sessionId: callInfo.sessionId, reason: 'rejected' })
    }
    setCallState('idle')
    setCallInfo(null)
  }

  function endCall(emitSocket = true) {
    if (emitSocket && callInfo?.sessionId) {
      socketRef.current?.emit('anon:call_end', { sessionId: callInfo.sessionId, reason: 'hangup' })
    }
    resetCall()
  }

  function toggleMute() {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0]
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled
      setIsMuted(!audioTrack.enabled)
    }
  }

  const handleIncomingCall = useCallback(({ sessionId, callerAnonId, callerAlias, callerAvatar, offer }) => {
    setCallInfo({ sessionId, callerAnonId, partnerAlias: callerAlias, partnerAvatar: callerAvatar, offer })
    setCallState('incoming')
  }, [])

  const handleCallAnswered = useCallback(
    async ({ answer }) => {
      if (!peerConnectionRef.current || !answer) return
      try {
        await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer))
        setCallState('connected')
        // The caller's timer starts here (it used to stay at 0:00).
        startTimer()
      } catch (err) {
        console.error('Failed to set remote description on answer:', err)
      }
    },
    [startTimer],
  )

  const handleIceCandidate = useCallback(async ({ candidate }) => {
    if (!peerConnectionRef.current || !candidate) return
    try {
      await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate))
    } catch (err) {
      console.error('Failed to add ICE candidate:', err)
    }
  }, [])

  return {
    callState,
    callInfo,
    isMuted,
    duration,
    remoteAudioRef,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    handleIncomingCall,
    handleCallAnswered,
    handleIceCandidate,
    handleCallEnded: resetCall,
  }
}
