import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../store/AuthContext.jsx'
import { queryKeys } from '../lib/queryKeys.ts'
import { cacheValueSetter } from '../lib/queryState.js'
import {
  getAnonymousProfile,
  getAnonymousRooms,
  getRoomMessages,
  randomizeAlias,
  getAvatarByKey,
  deleteAnonymousRoom,
  deleteRoomMessage,
  blockAnonymousUser,
  uploadAnonymousMedia,
  getAnonymousDirectChats,
  getDirectChatMessages,
  deleteAnonymousDirectChat,
  joinPrivateAnonymousRoom,
  requestRoomJoin,
  approveRoomJoin,
  rejectRoomJoin,
} from '../services/anonymousService.js'
import { compressImageToFile } from '../utils/imageUpload.js'
import { MicrophoneIcon, PhoneIcon, CloseIcon } from './MessagesPageIcons.jsx'
import { AnonymousProfileModal } from '../components/anonymous/AnonymousProfileModal.jsx'
import { AnonymousRoomCreateModal } from '../components/anonymous/AnonymousRoomCreateModal.jsx'
import { JoinPrivateRoomModal } from '../components/anonymous/JoinPrivateRoomModal.jsx'
import { RoomJoinApprovalModal } from '../components/anonymous/RoomJoinApprovalModal.jsx'
import { AnonymousRoomMembersModal } from '../components/anonymous/AnonymousRoomMembersModal.jsx'
import { GuestLoungeGateModal } from '../components/anonymous/GuestLoungeGateModal.jsx'
import {
  SentRequestModal,
  RevealConfirmModal,
  ExitConfirmModal,
} from '../components/anonymous/LoungeNotificationModals.jsx'
import {
  DisclaimerModal,
  GuestTimeoutModal,
} from '../components/anonymous/LoungeDisclaimerModal.jsx'
import i18n from '../i18n/index.js'
import { loungeTranslations } from '../components/anonymous/loungeTranslations.js'
import DialogPanel from '../components/ui/DialogPanel.jsx'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js'
import { useAnonymousCall } from '../features/lounge/hooks/useAnonymousCall.js'
import { useLoungeSocket } from '../features/lounge/hooks/useLoungeSocket.js'
import LoungeComposer from '../features/lounge/components/LoungeComposer.jsx'
import LoungeMessageList from '../features/lounge/components/LoungeMessageList.jsx'
import LoungeChatHeader from '../features/lounge/components/LoungeChatHeader.jsx'
import LoungeSidebar from '../features/lounge/components/LoungeSidebar.jsx'
import LoungeHeader from '../features/lounge/components/LoungeHeader.jsx'

// Register lounge translations for all supported languages dynamically
Object.entries(loungeTranslations).forEach(([locale, data]) => {
  i18n.addResourceBundle(locale, 'translation', { lounge: data }, true, true)
})

// Lounge data is cached per signed-in user (the query cache is cleared when the user changes).
// The chat list used to be copied to localStorage under one key for every account.
const LEGACY_DIRECT_CHATS_STORAGE_KEY = 'nest_anon_direct_chats'
const LOUNGE_ROOMS_KEY = queryKeys.anonymous.rooms()
const LOUNGE_PROFILE_KEY = [...queryKeys.anonymous.all, 'profile']
const LOUNGE_DIRECT_CHATS_KEY = queryKeys.anonymous.directChats()
const NO_ROOMS = []
const NO_CHATS = []

export default function AnonymousLoungePage() {
  const { lang = 'tr' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { user, isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const roomsQuery = useQuery({
    queryKey: LOUNGE_ROOMS_KEY,
    queryFn: async () => (await getAnonymousRooms()) || [],
    staleTime: 30 * 1000,
  })
  const rooms = roomsQuery.data || NO_ROOMS
  const setRooms = useMemo(() => cacheValueSetter(queryClient, LOUNGE_ROOMS_KEY, []), [queryClient])
  const profileQuery = useQuery({
    queryKey: LOUNGE_PROFILE_KEY,
    queryFn: getAnonymousProfile,
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  })
  const anonProfile = isAuthenticated ? profileQuery.data ?? null : null
  const setAnonProfile = useMemo(() => cacheValueSetter(queryClient, LOUNGE_PROFILE_KEY, null), [queryClient])
  const directChatsQuery = useQuery({
    queryKey: LOUNGE_DIRECT_CHATS_KEY,
    queryFn: async () => {
      const chats = await getAnonymousDirectChats()
      return Array.isArray(chats) ? chats : []
    },
    enabled: isAuthenticated,
    staleTime: 30 * 1000,
  })
  const directChats = isAuthenticated ? directChatsQuery.data || NO_CHATS : NO_CHATS
  const setDirectChats = useMemo(() => cacheValueSetter(queryClient, LOUNGE_DIRECT_CHATS_KEY, []), [queryClient])

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_DIRECT_CHATS_STORAGE_KEY)
    } catch {
      // Storage can be unavailable (private mode); nothing was kept there then.
    }
  }, [])

  // State: Profile & Status
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [membersModalOpen, setMembersModalOpen] = useState(false)
  const [createRoomModalOpen, setCreateRoomModalOpen] = useState(false)
  const [joinPrivateModalOpen, setJoinPrivateModalOpen] = useState(false)
  const [approvalModalOpen, setApprovalModalOpen] = useState(false)
  const [isRequestingJoin, setIsRequestingJoin] = useState(false)
  const [gateModalOpen, setGateModalOpen] = useState(false)
  const [gateActionLabel, setGateActionLabel] = useState('')
  const [showExitConfirmModal, setShowExitConfirmModal] = useState(false)
  const [activeMenuId, setActiveMenuId] = useState(null)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [sentRequestModal, setSentRequestModal] = useState(null)
  const [revealConfirmModal, setRevealConfirmModal] = useState(null)
  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false)
  const [dontShowAgainDisclaimer, setDontShowAgainDisclaimer] = useState(false)
  const [guestTimeoutModalOpen, setGuestTimeoutModalOpen] = useState(false)

  // 20-Second Guest Timer: Non-authenticated visitors get a blurred screen and registration prompt
  useEffect(() => {
    if (isAuthenticated) {
      setGuestTimeoutModalOpen(false)
      return
    }

    const timer = setTimeout(() => {
      setGuestTimeoutModalOpen(true)
    }, 20000)

    return () => clearTimeout(timer)
  }, [isAuthenticated])

  // State: Rooms & Online
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [roomMessages, setRoomMessages] = useState([])
  const [onlineRadarUsers, setOnlineRadarUsers] = useState([])
  const [radarFilter, setRadarFilter] = useState('all') // 'all', 'female', 'male'
  const [roomFilter, setRoomFilter] = useState('all') // 'all', 'joined'
  const [roomUnreadMap, setRoomUnreadMap] = useState({})
  const [joinedRoomIds, setJoinedRoomIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nest_anon_joined_rooms')
      return saved ? JSON.parse(saved) : []
    } catch (_) {
      return []
    }
  })
  const [mutedRoomIds, setMutedRoomIds] = useState(() => {
    try {
      const saved = localStorage.getItem('nest_anon_muted_rooms')
      return saved ? JSON.parse(saved) : []
    } catch (_) {
      return []
    }
  })

  const selectedRoomRef = useRef(selectedRoom)
  const mutedRoomIdsRef = useRef(mutedRoomIds)
  const joinedRoomIdsRef = useRef(joinedRoomIds)

  useEffect(() => {
    selectedRoomRef.current = selectedRoom
  }, [selectedRoom])

  useEffect(() => {
    mutedRoomIdsRef.current = mutedRoomIds
  }, [mutedRoomIds])

  useEffect(() => {
    joinedRoomIdsRef.current = joinedRoomIds
  }, [joinedRoomIds])

  // State: Direct Chat (1-on-1)
  const [activeDirectSession, setActiveDirectSession] = useState(null)
  const [directMessages, setDirectMessages] = useState([])
  const [incomingDirectRequest, setIncomingDirectRequest] = useState(null)
  const [partnerRequestedReveal, setPartnerRequestedReveal] = useState(false)
  const [myRequestedReveal, setMyRequestedReveal] = useState(false)
  const [revealedUsers, setRevealedUsers] = useState(null)

  // State: Peer Typing
  const [isPeerTyping, setIsPeerTyping] = useState(false)
  const [typingSessionsMap, setTypingSessionsMap] = useState({})
  const typingSessionTimeoutsRef = useRef({})
  const peerTypingTimeoutRef = useRef(null)
  const myTypingTimeoutRef = useRef(null)
  const isMeTypingRef = useRef(false)
  const lastTypingEmitTimeRef = useRef(0)
  const activeDirectSessionRef = useRef(activeDirectSession)

  useEffect(() => {
    activeDirectSessionRef.current = activeDirectSession
    setIsPeerTyping(false)
    if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
    if (myTypingTimeoutRef.current) clearTimeout(myTypingTimeoutRef.current)
    isMeTypingRef.current = false
    lastTypingEmitTimeRef.current = 0
  }, [activeDirectSession])

  // State: Matchmaking
  const [isMatching, setIsMatching] = useState(false)

  // State: UI Tabs
  const [sideTab, setSideTab] = useState('rooms') // 'rooms', 'chats', 'radar'
  const [mobileTab, setMobileTab] = useState('rooms') // 'rooms', 'radar', 'chat'

  // Derived state: Unread direct chats & notification counts
  const unreadDirectChats = useMemo(() => {
    return directChats.filter((c) => (c.unreadCount && c.unreadCount > 0) || c.hasUnread)
  }, [directChats])

  const totalUnreadDirectCount = useMemo(() => {
    return directChats.reduce((sum, c) => sum + (c.unreadCount || (c.hasUnread ? 1 : 0)), 0)
  }, [directChats])

  const allPendingRoomRequests = useMemo(() => {
    const list = []
    const currentUserId = user?.id || user?._id
    const isOwnerOrAdmin = (r) =>
      r.isOwner || (currentUserId && r.createdBy === currentUserId) || r.creatorAlias === anonProfile?.alias || user?.role === 'admin'

    rooms.forEach((room) => {
      if (isOwnerOrAdmin(room) && Array.isArray(room.pendingRequests)) {
        room.pendingRequests.forEach((req) => {
          list.push({
            ...req,
            roomId: room.id,
            roomName: room.name,
          })
        })
      }
    })
    return list
  }, [rooms, user, anonProfile])

  const totalUnreadRoomCount = useMemo(() => {
    return Object.entries(roomUnreadMap).reduce((acc, [rId, data]) => {
      if (mutedRoomIds.includes(rId)) return acc
      return acc + (data?.count || 0)
    }, 0)
  }, [roomUnreadMap, mutedRoomIds])

  const hasAnyRoomMention = useMemo(() => {
    return Object.entries(roomUnreadMap).some(([rId, data]) => {
      if (mutedRoomIds.includes(rId)) return false
      return Boolean(data?.hasMention)
    })
  }, [roomUnreadMap, mutedRoomIds])

  const unreadNotificationsCount = useMemo(() => {
    return (
      (incomingDirectRequest ? 1 : 0) +
      totalUnreadDirectCount +
      totalUnreadRoomCount +
      allPendingRoomRequests.length
    )
  }, [incomingDirectRequest, totalUnreadDirectCount, totalUnreadRoomCount, allPendingRoomRequests.length])

  const displayedRooms = useMemo(() => {
    if (roomFilter === 'joined') {
      return rooms.filter((r) => joinedRoomIds.includes(r.id) || joinedRoomIds.includes(r._id))
    }
    return rooms
  }, [rooms, roomFilter, joinedRoomIds])

  function handleJoinRoom(roomId) {
    if (!roomId) return
    setJoinedRoomIds((prev) => {
      if (prev.includes(roomId)) return prev
      const next = [...prev, roomId]
      try {
        localStorage.setItem('nest_anon_joined_rooms', JSON.stringify(next))
      } catch (_) {}
      return next
    })
  }

  function handleToggleJoinRoom(roomId) {
    if (!roomId) return
    setJoinedRoomIds((prev) => {
      const exists = prev.includes(roomId)
      const next = exists ? prev.filter((id) => id !== roomId) : [...prev, roomId]
      try {
        localStorage.setItem('nest_anon_joined_rooms', JSON.stringify(next))
      } catch (_) {}
      return next
    })
  }

  function handleToggleMuteRoom(roomId) {
    if (!roomId) return
    setMutedRoomIds((prev) => {
      const exists = prev.includes(roomId)
      const next = exists ? prev.filter((id) => id !== roomId) : [...prev, roomId]
      try {
        localStorage.setItem('nest_anon_muted_rooms', JSON.stringify(next))
      } catch (_) {}
      return next
    })
  }

  function handleSelectRoom(room) {
    setActiveDirectSession(null)
    setSelectedRoom(room)
    setMobileTab('chat')
    const rId = room.id || room._id
    setRoomUnreadMap((prev) => {
      if (!prev[rId]) return prev
      const next = { ...prev }
      delete next[rId]
      return next
    })
    socketRef.current?.emit('anon:join_room', { roomId: rId })
  }

  // Input states
  const [messageInput, setMessageInput] = useState('')
  const messagesEndRef = useRef(null)
  const messagesContainerRef = useRef(null)
  const chatInputRef = useRef(null)

  // Socket instance ref
  const socketRef = useRef(null)

  // Media (Image) upload states
  const [isUploadingMedia, setIsUploadingMedia] = useState(false)
  const [selectedImage, setSelectedImage] = useState(null)
  const [selectedImagePreview, setSelectedImagePreview] = useState('')
  const [uploadedMediaItem, setUploadedMediaItem] = useState(null)
  const [alertModal, setAlertModal] = useState(null)
  const imageInputRef = useRef(null)

  function showAlert(message, title = 'Bilgilendirme', tone = 'error') {
    setAlertModal({ title, message, tone })
  }

  // Voice recording states
  const voiceRecorder = useVoiceRecorder({
    onRecorded: (file, duration) => sendRecordedVoice(file, duration),
    onError: (reason) =>
      reason === 'unsupported'
        ? showAlert('Tarayıcınız ses kaydını desteklemiyor.', 'Tarayıcı Desteği')
        : showAlert('Mikrofon erişimi engellendi. Lütfen tarayıcı ayarlarından mikrofon iznini verin.', 'Mikrofon İzni Gerekli'),
  })
  const { isRecording: isRecordingVoice, duration: recordingDuration, cancel: cancelVoiceRecording } = voiceRecorder

  // WebRTC Anonymous Voice Calling
  const anonCall = useAnonymousCall({
    socketRef,
    onError: (stage, err) =>
      stage === 'start'
        ? showAlert('Sesli arama başlatılamadı: ' + (err.message || 'Mikrofon izni verilmedi'), 'Arama Başlatılamadı')
        : showAlert('Arama yanıtlanamadı: ' + err.message, 'Arama Hatası'),
  })
  const {
    callState: anonCallState,
    callInfo: anonCallInfo,
    isMuted: isCallMuted,
    duration: callDuration,
    remoteAudioRef,
    acceptCall: acceptAnonymousCall,
    rejectCall: rejectAnonymousCall,
    endCall: endAnonymousCall,
    toggleMute: toggleCallMute,
    handleIncomingCall,
    handleCallAnswered,
    handleIceCandidate,
    handleCallEnded,
  } = anonCall
  const startAnonymousCall = () => anonCall.startCall(activeDirectSession)
  const lastOpenedChatKeyRef = useRef(null)

  // 1. Once lounge data has loaded: pick the first room, and open the identity dialog on a first visit.
  const hasPickedInitialRoomRef = useRef(false)
  useEffect(() => {
    if (hasPickedInitialRoomRef.current || !roomsQuery.isSuccess) return
    hasPickedInitialRoomRef.current = true
    if (rooms.length) {
      setSelectedRoom((current) => current || rooms[0])
    }
  }, [rooms, roomsQuery.isSuccess])

  const profileCheckedForUserRef = useRef(null)
  useEffect(() => {
    if (!isAuthenticated || !profileQuery.isSuccess) return
    const currentUserId = user?.id || user?._id
    if (profileCheckedForUserRef.current === currentUserId) return
    profileCheckedForUserRef.current = currentUserId
    const prof = profileQuery.data
    const isConfigured = Boolean(
      prof?.hasConfigured ||
        (currentUserId && localStorage.getItem(`nest_anon_profile_configured_${currentUserId}`)),
    )
    // A first visit opens the anonymous identity editor; a configured identity stays as it is.
    setShowDisclaimerModal(false)
    setProfileModalOpen(!isConfigured)
  }, [isAuthenticated, profileQuery.data, profileQuery.isSuccess, user?._id, user?.id])

  // If the URL has ?roomCode=XYZ, join and select that private room.
  useEffect(() => {
    if (!isAuthenticated) return undefined
    const roomCodeParam = new URLSearchParams(window.location.search).get('roomCode')
    if (!roomCodeParam) return undefined
    let isMounted = true
    joinPrivateAnonymousRoom(roomCodeParam)
      .then((joined) => {
        if (!joined || !isMounted) return
        setRooms((prev) => (prev.some((r) => r.id === joined.id) ? prev : [joined, ...prev]))
        setSelectedRoom(joined)
        setActiveDirectSession(null)
        setMobileTab('chat')
      })
      .catch((codeErr) => {
        console.warn('Auto-join private room error:', codeErr)
      })
    return () => {
      isMounted = false
    }
  }, [isAuthenticated, setRooms])

  // 2. Connect to Socket if authenticated
  useLoungeSocket({
    isAuthenticated,
    t,
    handleIncomingCall,
    handleCallAnswered,
    handleIceCandidate,
    handleCallEnded,
    activeDirectSessionRef,
    mutedRoomIdsRef,
    peerTypingTimeoutRef,
    selectedRoomRef,
    socketRef,
    typingSessionTimeoutsRef,
    setActiveDirectSession,
    setAnonProfile,
    setConfirmDialog,
    setDirectChats,
    setDirectMessages,
    setIncomingDirectRequest,
    setIsMatching,
    setIsPeerTyping,
    setMembersModalOpen,
    setMobileTab,
    setMyRequestedReveal,
    setOnlineRadarUsers,
    setPartnerRequestedReveal,
    setRevealedUsers,
    setRoomMessages,
    setRoomUnreadMap,
    setRooms,
    setSelectedRoom,
    setSentRequestModal,
    setSideTab,
    setTypingSessionsMap,
    showAlert,
  })

  // Global Outside-Click Listener for 3-dot dropdown menus
  useEffect(() => {
    function handleOutsideClick(e) {
      if (!e.target.closest('[data-dropdown-container]')) {
        setActiveMenuId(null)
      }
    }
    window.addEventListener('click', handleOutsideClick)
    return () => window.removeEventListener('click', handleOutsideClick)
  }, [])

  // 3. Load Room Messages when selectedRoom changes
  useEffect(() => {
    if (!selectedRoom?.id) return
    // Don't attempt to load messages or join socket room if the user is not yet a member of a private room
    if (selectedRoom.isPrivate && !selectedRoom.isMember) return

    let isMounted = true
    getRoomMessages(selectedRoom.id)
      .then((msgs) => {
        if (isMounted) setRoomMessages(msgs || [])
      })
      .catch(console.error)

    // The socket client is a single shared instance, so holding it here is safe.
    const socket = socketRef.current
    if (socket?.connected) {
      socket.emit('anon:join_room', { roomId: selectedRoom.id })
    }

    return () => {
      isMounted = false
      if (socket?.connected) {
        socket.emit('anon:leave_room', { roomId: selectedRoom.id })
      }
    }
  }, [selectedRoom?.id, selectedRoom?.isMember, selectedRoom?.isPrivate])

  // Window Scroll Lock: Ensure the browser window/body is strictly locked at 0 on mobile
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [mobileTab, selectedRoom?.id, activeDirectSession?.sessionId])

  // Container-isolated auto scroll to bottom without shaking or shifting the window
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight
      }
    }

    scrollToBottom()
    const frameId = requestAnimationFrame(scrollToBottom)
    const timeoutId = setTimeout(scrollToBottom, 60)

    return () => {
      cancelAnimationFrame(frameId)
      clearTimeout(timeoutId)
    }
  }, [roomMessages, directMessages, isPeerTyping, mobileTab, selectedRoom?.id, activeDirectSession?.sessionId])

  // Action Guards for Guests
  function requireAuth(actionText, callback) {
    if (!isAuthenticated) {
      setGateActionLabel(actionText)
      setGateModalOpen(true)
      return
    }
    if (callback) callback()
  }

  // Image selection, client-side compression and immediate upload/processing
  async function handleImageSelect(e) {
    const file = e.target.files?.[0]
    if (!file) return

    // Immediately show preview from raw file and mark uploading/processing
    const rawPreviewUrl = URL.createObjectURL(file)
    setSelectedImagePreview(rawPreviewUrl)
    setIsUploadingMedia(true)
    setUploadedMediaItem(null)
    setSelectedImage(file)

    try {
      // 1. Compress image to clean EXIF and reduce bandwidth
      let compressedFile = file
      try {
        compressedFile = await compressImageToFile(file, {
          maxWidth: 1600,
          maxHeight: 1600,
          quality: 0.82,
          maxBytes: 1.2 * 1024 * 1024,
        })
      } catch (compressionErr) {
        console.warn('Image compression fallback:', compressionErr)
      }

      // 2. Upload to server to process and get durable URL
      const formData = new FormData()
      formData.append('media', compressedFile)
      const resMedia = await uploadAnonymousMedia(formData)

      if (resMedia && resMedia.length > 0) {
        const item = resMedia[0]
        setUploadedMediaItem({ ...item, type: 'image' })
        setSelectedImage(compressedFile)
      } else {
        throw new Error('Dosya işlenemedi.')
      }
    } catch (err) {
      console.error('Image upload error:', err)
      showAlert(err.message || 'Görsel işlenemedi.', 'Görsel Hatası')
      clearSelectedImage()
    } finally {
      setIsUploadingMedia(false)
    }
  }

  function clearSelectedImage() {
    setSelectedImage(null)
    setUploadedMediaItem(null)
    setIsUploadingMedia(false)
    if (selectedImagePreview) {
      URL.revokeObjectURL(selectedImagePreview)
      setSelectedImagePreview('')
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = ''
    }
  }

  // Voice recording handlers
  function startVoiceRecording() {
    if (isRecordingVoice || isUploadingMedia) return

    requireAuth(t('lounge.gateModal.toSendMessage', { defaultValue: 'Sesli mesaj göndermek için' }), () => {
      voiceRecorder.start()
    })
  }

  function stopVoiceRecordingAndSend() {
    voiceRecorder.stop(true)
  }

  async function sendRecordedVoice(audioFile, duration) {
    setIsUploadingMedia(true)
    try {
      const formData = new FormData()
      formData.append('media', audioFile)
      formData.set('durationSeconds', String(duration))
      const uploadedMedia = await uploadAnonymousMedia(formData)

      if (uploadedMedia && uploadedMedia.length > 0) {
        const mediaItem = { ...uploadedMedia[0], type: 'audio', durationSeconds: duration }

        if (activeDirectSession) {
          socketRef.current?.emit('anon:send_direct_message', {
            sessionId: activeDirectSession.sessionId,
            text: '',
            media: [mediaItem],
          })
        } else if (selectedRoom) {
          handleJoinRoom(selectedRoom.id)
          socketRef.current?.emit('anon:send_room_message', {
            roomId: selectedRoom.id,
            text: '',
            media: [mediaItem],
          })
        }
      }
    } catch (err) {
      console.error('Audio upload error:', err)
      showAlert('Sesli mesaj gönderilemedi: ' + (err.message || 'Bilinmeyen hata'), 'Sesli Mesaj Hatası')
    } finally {
      setIsUploadingMedia(false)
    }
  }

  // Room Message Submit
  async function handleSendRoomMessage(e) {
    e?.preventDefault?.()
    const text = messageInput.trim()
    if ((!text && !uploadedMediaItem) || !selectedRoom || isUploadingMedia) return

    requireAuth(t('lounge.gateModal.toSendMessage', { defaultValue: 'Odaya mesaj yazmak için' }), () => {
      const media = uploadedMediaItem ? [uploadedMediaItem] : []

      if (socketRef.current?.connected) {
        handleJoinRoom(selectedRoom.id)
        socketRef.current.emit('anon:send_room_message', {
          roomId: selectedRoom.id,
          text,
          media,
        })
        setMessageInput('')
        clearSelectedImage()
        // Mobilde klavyenin kapanmaması için input odağını koru
        setTimeout(() => {
          chatInputRef.current?.focus()
        }, 10)
      }
    })
  }

  // Handle typing indicator for direct messages
  function handleMessageInputChange(e) {
    const val = e.target.value
    setMessageInput(val)

    if (!activeDirectSession || !isAuthenticated) return

    const activeSessionId = activeDirectSession.chatKey || activeDirectSession.sessionId
    if (!activeSessionId) return

    const socket = socketRef.current
    if (!socket?.connected) return

    if (val.length === 0) {
      if (isMeTypingRef.current) {
        isMeTypingRef.current = false
        socket.emit('anon:typing_stop', { sessionId: activeSessionId })
      }
      if (myTypingTimeoutRef.current) {
        clearTimeout(myTypingTimeoutRef.current)
      }
      return
    }

    const now = Date.now()
    if (!isMeTypingRef.current || now - lastTypingEmitTimeRef.current > 1500) {
      isMeTypingRef.current = true
      lastTypingEmitTimeRef.current = now
      socket.emit('anon:typing_start', { sessionId: activeSessionId })
    }

    if (myTypingTimeoutRef.current) {
      clearTimeout(myTypingTimeoutRef.current)
    }

    myTypingTimeoutRef.current = setTimeout(() => {
      isMeTypingRef.current = false
      socket.emit('anon:typing_stop', { sessionId: activeSessionId })
    }, 2500)
  }

  // Direct Message Submit
  async function handleSendDirectMessage(e) {
    e?.preventDefault?.()
    const text = messageInput.trim()
    if ((!text && !uploadedMediaItem) || !activeDirectSession || isUploadingMedia) return

    const media = uploadedMediaItem ? [uploadedMediaItem] : []

    if (socketRef.current?.connected) {
      const activeSessionId = activeDirectSession.chatKey || activeDirectSession.sessionId
      socketRef.current.emit('anon:send_direct_message', {
        sessionId: activeSessionId,
        text,
        media,
      })
      if (myTypingTimeoutRef.current) {
        clearTimeout(myTypingTimeoutRef.current)
      }
      if (isMeTypingRef.current) {
        isMeTypingRef.current = false
        socketRef.current.emit('anon:typing_stop', { sessionId: activeSessionId })
      }
      setMessageInput('')
      clearSelectedImage()
      // Mobilde klavyenin kapanmaması için input odağını koru
      setTimeout(() => {
        chatInputRef.current?.focus()
      }, 10)
    }
  }

  // Open Chat Helper (Persistent MongoDB chat)
  const openSelectedChat = useCallback(async (chat) => {
    const key = chat.chatKey || chat.sessionId
    const isOnline = onlineRadarUsers.some(
      (u) => u.anonymousId === chat.partner?.anonymousId
    )
    setSelectedRoom(null)
    setActiveDirectSession({
      sessionId: key,
      chatKey: key,
      partner: chat.partner,
      isOffline: !isOnline,
    })
    setMobileTab('chat')

    // Reset unread count locally
    setDirectChats((prev) =>
      prev.map((c) =>
        (c.chatKey || c.sessionId) === key
          ? { ...c, unreadCount: 0, hasUnread: false }
          : c
      )
    )

    socketRef.current?.emit('anon:join_direct', { chatKey: key, sessionId: key })
    socketRef.current?.emit('anon:mark_messages_read', { chatKey: key, sessionId: key })

    try {
      const msgs = await getDirectChatMessages(key)
      setDirectMessages(msgs || [])
    } catch (err) {
      console.error('Failed to load messages for direct chat:', err)
      setDirectMessages([])
    }
  }, [onlineRadarUsers, setDirectChats])

  // Handle URL query parameters (?chat=... or ?room=...) for deep-linking from notifications
  useEffect(() => {
    if (!isAuthenticated) return
    const params = new URLSearchParams(location.search)
    const chatParam = params.get('chat')
    const roomParam = params.get('room')

    if (chatParam) {
      if (lastOpenedChatKeyRef.current === chatParam) {
        return
      }

      setSideTab('chats')
      const targetChat = directChats.find(
        (c) => c.chatKey === chatParam || c.sessionId === chatParam,
      )

      if (targetChat) {
        lastOpenedChatKeyRef.current = chatParam
        openSelectedChat(targetChat)
      } else {
        // Chat not yet in directChats state, re-fetch
        getAnonymousDirectChats()
          .then((chats) => {
            if (Array.isArray(chats)) {
              setDirectChats(chats)
              const found = chats.find(
                (c) => c.chatKey === chatParam || c.sessionId === chatParam,
              )
              if (found) {
                lastOpenedChatKeyRef.current = chatParam
                openSelectedChat(found)
              }
            }
          })
          .catch(console.error)
      }
    } else {
      lastOpenedChatKeyRef.current = null
      if (roomParam && rooms.length > 0) {
        const targetRoom = rooms.find(
          (r) => r.id === roomParam || r._id === roomParam,
        )
        if (targetRoom && selectedRoom?.id !== targetRoom.id) {
          setSelectedRoom(targetRoom)
          setActiveDirectSession(null)
          setSideTab('rooms')
          setMobileTab('rooms')
        }
      }
    }
  }, [location.search, directChats, rooms, isAuthenticated, openSelectedChat, selectedRoom?.id, setDirectChats])

  // Select Chat from Sohbet List
  function handleSelectChatFromList(chat) {
    const key = chat.chatKey || chat.sessionId
    if (
      activeDirectSession &&
      (activeDirectSession.sessionId === key ||
        activeDirectSession.chatKey === key ||
        activeDirectSession.partner?.anonymousId === chat.partner?.anonymousId)
    ) {
      setMobileTab('chat')
      return
    }

    if (activeDirectSession) {
      socketRef.current?.emit('anon:leave_direct', {
        sessionId: activeDirectSession.chatKey || activeDirectSession.sessionId,
      })
    }

    openSelectedChat(chat)
  }

  // Delete / Remove Chat from History
  function handleDeleteDirectChat(chatKey) {
    const key = chatKey || activeDirectSession?.chatKey || activeDirectSession?.sessionId
    if (!key) return
    setActiveMenuId(null)

    setConfirmDialog({
      icon: '🗑️',
      iconBg: 'linear-gradient(135deg, #ef4444, #dc2626)',
      title: t('lounge.chats.deleteChatTitle', { defaultValue: 'Sohbeti Sil' }),
      description: t('lounge.chats.deleteChatDesc', {
        defaultValue:
          'Bu sohbeti listenizden silmek istediğinize emin misiniz? Sohbet listenizden kaldırılacaktır.',
      }),
      confirmText: t('common.delete', { defaultValue: 'Sil' }),
      isDanger: true,
      onConfirm: async () => {
        try {
          await deleteAnonymousDirectChat(key)
        } catch (err) {
          console.error('Delete direct chat error:', err)
        }
        if (socketRef.current) {
          socketRef.current.emit('anon:delete_direct_chat', { chatKey: key })
        }
        setDirectChats((prev) => prev.filter((c) => (c.chatKey || c.sessionId) !== key))

        if (activeDirectSession && (activeDirectSession.chatKey === key || activeDirectSession.sessionId === key)) {
          setActiveDirectSession(null)
          setDirectMessages([])
          setMobileTab('rooms')
        }
      },
    })
  }

  function handleRemoveChat(chatId) {
    handleDeleteDirectChat(chatId)
  }

  // Direct Chat Request Handlers
  function handleRequestDirectChat(targetUser) {
    requireAuth(t('lounge.gateModal.toStartChat', { defaultValue: 'Anonim sohbet başlatmak için' }), () => {
      if (socketRef.current?.connected) {
        socketRef.current.emit(
          'anon:direct_request',
          { targetAnonymousId: targetUser.anonymousId },
          (res) => {
            if (res?.success) {
              setSentRequestModal({
                alias: targetUser.alias,
                avatarKey: targetUser.avatarKey,
              })
            } else {
              showAlert(res?.error || t('lounge.radar.requestFailed', { defaultValue: 'Sohbet isteği iletilemedi.' }), 'Sohbet İsteği')
            }
          },
        )
      }
    })
  }

  function handleAcceptDirectRequest() {
    if (!incomingDirectRequest || !socketRef.current) return
    socketRef.current.emit('anon:direct_accept', {
      requesterAnonymousId: incomingDirectRequest.anonymousId,
    })
    setIncomingDirectRequest(null)
  }

  function handleRejectDirectRequest() {
    if (!incomingDirectRequest || !socketRef.current) return
    socketRef.current.emit('anon:direct_reject', {
      requesterAnonymousId: incomingDirectRequest.anonymousId,
    })
    setIncomingDirectRequest(null)
  }

  async function handleApproveRoomJoinRequest(roomId, requesterAnonymousId) {
    if (!roomId || !requesterAnonymousId) return
    if (socketRef.current?.connected) {
      socketRef.current.emit(
        'anon:approve_room_join',
        { roomId, requesterAnonymousId },
        (result) => {
          if (result?.success) {
            setRooms((prev) =>
              prev.map((r) =>
                r.id === roomId
                  ? {
                      ...r,
                      pendingRequests: (r.pendingRequests || []).filter(
                        (p) => p.anonymousId !== requesterAnonymousId,
                      ),
                    }
                  : r,
              ),
            )
            setSelectedRoom((prev) =>
              prev?.id === roomId
                ? {
                    ...prev,
                    pendingRequests: (prev.pendingRequests || []).filter(
                      (p) => p.anonymousId !== requesterAnonymousId,
                    ),
                  }
                : prev,
            )
          }
        },
      )
    } else {
      try {
        await approveRoomJoin(roomId, requesterAnonymousId)
        setRooms((prev) =>
          prev.map((r) =>
            r.id === roomId
              ? {
                  ...r,
                  pendingRequests: (r.pendingRequests || []).filter(
                    (p) => p.anonymousId !== requesterAnonymousId,
                  ),
                }
              : r,
          ),
        )
        setSelectedRoom((prev) =>
          prev?.id === roomId
            ? {
                ...prev,
                pendingRequests: (prev.pendingRequests || []).filter(
                  (p) => p.anonymousId !== requesterAnonymousId,
                ),
              }
            : prev,
        )
      } catch (err) {
        console.error('approveRoomJoin error:', err)
      }
    }
  }

  async function handleRejectRoomJoinRequest(roomId, requesterAnonymousId) {
    if (!roomId || !requesterAnonymousId) return
    if (socketRef.current?.connected) {
      socketRef.current.emit(
        'anon:reject_room_join',
        { roomId, requesterAnonymousId },
        (result) => {
          if (result?.success) {
            setRooms((prev) =>
              prev.map((r) =>
                r.id === roomId
                  ? {
                      ...r,
                      pendingRequests: (r.pendingRequests || []).filter(
                        (p) => p.anonymousId !== requesterAnonymousId,
                      ),
                    }
                  : r,
              ),
            )
            setSelectedRoom((prev) =>
              prev?.id === roomId
                ? {
                    ...prev,
                    pendingRequests: (prev.pendingRequests || []).filter(
                      (p) => p.anonymousId !== requesterAnonymousId,
                    ),
                  }
                : prev,
            )
          }
        },
      )
    } else {
      try {
        await rejectRoomJoin(roomId, requesterAnonymousId)
        setRooms((prev) =>
          prev.map((r) =>
            r.id === roomId
              ? {
                  ...r,
                  pendingRequests: (r.pendingRequests || []).filter(
                    (p) => p.anonymousId !== requesterAnonymousId,
                  ),
                }
              : r,
          ),
        )
        setSelectedRoom((prev) =>
          prev?.id === roomId
            ? {
                ...prev,
                pendingRequests: (prev.pendingRequests || []).filter(
                  (p) => p.anonymousId !== requesterAnonymousId,
                ),
              }
            : prev,
        )
      } catch (err) {
        console.error('rejectRoomJoin error:', err)
      }
    }
  }

  // Quick Matchmaking
  function handleToggleQuickMatch() {
    requireAuth(t('lounge.gateModal.toMatchRandom', { defaultValue: 'Rastgele biriyle eşleşmek için' }), () => {
      if (!socketRef.current) return

      if (isMatching) {
        socketRef.current.emit('anon:cancel_quick_match')
        setIsMatching(false)
      } else {
        setIsMatching(true)
        socketRef.current.emit('anon:quick_match', {}, (res) => {
          if (res?.matched) {
            setIsMatching(false)
          } else if (!res?.success) {
            setIsMatching(false)
            showAlert(res?.error || t('lounge.banner.matchFailed', { defaultValue: 'Eşleşme başlatılamadı.' }), 'Kader Çarkı')
          }
        })
      }
    })
  }

  // Reveal Identity Modal Triggers
  function handleTriggerRevealModal() {
    if (myRequestedReveal) return
    if (partnerRequestedReveal) {
      setRevealConfirmModal('accept')
    } else {
      setRevealConfirmModal('request')
    }
  }

  function executeRequestReveal() {
    if (!activeDirectSession || !socketRef.current) return
    socketRef.current.emit('anon:reveal_identity_request', {
      sessionId: activeDirectSession.chatKey || activeDirectSession.sessionId,
    })
    setMyRequestedReveal(true)
  }

  // Delete Room Message (Pop-up Onaylı)
  function promptDeleteMessage(msgId) {
    setActiveMenuId(null)
    setConfirmDialog({
      icon: '🗑️',
      iconBg: 'linear-gradient(135deg, #ef4444, #dc2626)',
      title: t('lounge.messages.deleteTitle', { defaultValue: 'Mesajı Sil' }),
      description: t('lounge.messages.deleteDesc', {
        defaultValue:
          'Bu mesajı silmek istediğinize emin misiniz? Mesaj hem sizin hem de odadaki tüm katılımcıların ekranından anında kaldırılacaktır.',
      }),
      confirmText: t('lounge.messages.confirmDelete', { defaultValue: 'Evet, Sil' }),
      isDanger: true,
      onConfirm: async () => {
        if (activeDirectSession) {
          setDirectMessages((prev) => prev.filter((m) => m.id !== msgId))
          return
        }

        try {
          if (socketRef.current?.connected) {
            socketRef.current.emit('anon:delete_room_message', {
              messageId: msgId,
              roomId: selectedRoom?.id,
            })
          } else {
            await deleteRoomMessage(msgId)
            setRoomMessages((prev) => prev.filter((m) => m.id !== msgId))
          }
        } catch (err) {
          showAlert(err.message || 'Mesaj silinemedi.', 'Silme Hatası')
        }
      },
    })
  }

  // Delete Custom Room (Pop-up Onaylı)
  function promptDeleteRoom(room) {
    setActiveMenuId(null)
    if (!room) return
    setConfirmDialog({
      icon: '🗑️',
      iconBg: 'linear-gradient(135deg, #ef4444, #991b1b)',
      title: t('lounge.rooms.deleteTitle', { defaultValue: 'Odayı Sil ve Kapat' }),
      description: t('lounge.rooms.deleteDesc', {
        roomName: room.name,
        defaultValue: `"${room.name}" odasını ve içindeki tüm sohbet geçmişini kalıcı olarak silmek istediğinize emin misiniz? Odadaki herkes ana odaya aktarılacaktır.`,
      }),
      confirmText: t('lounge.rooms.confirmDelete', { defaultValue: 'Evet, Odayı Sil' }),
      isDanger: true,
      onConfirm: async () => {
        try {
          if (socketRef.current?.connected) {
            socketRef.current.emit('anon:delete_room', { roomId: room.id })
          } else {
            await deleteAnonymousRoom(room.id)
          }
          const latestRooms = await getAnonymousRooms()
          setRooms(latestRooms || [])
          if (latestRooms && latestRooms.length > 0) {
            setSelectedRoom(latestRooms[0])
          } else {
            setSelectedRoom(null)
          }
        } catch (err) {
          showAlert(err.message || 'Oda silinemedi.', 'Oda Silme Hatası')
        }
      },
    })
  }

  // Block Anonymous User (Pop-up Onaylı)
  function promptBlockUser(targetAnonymousId, targetAlias) {
    setActiveMenuId(null)
    setConfirmDialog({
      icon: '🚫',
      iconBg: 'linear-gradient(135deg, #f97316, #dc2626)',
      title: t('lounge.radar.blockTitle', { defaultValue: 'Kullanıcıyı Engelle' }),
      description: t('lounge.radar.blockDesc', {
        alias: targetAlias || 'Bu kullanıcıyı',
        defaultValue: `"${targetAlias || 'Bu kullanıcıyı'}" engellemek istediğinize emin misiniz? Mevcut sohbet sonlandırılacak, bu kullanıcı size bir daha mesaj gönderemeyecek ve radarda görünmeyecektir.`,
      }),
      confirmText: t('lounge.radar.confirmBlock', { defaultValue: 'Evet, Engelle' }),
      isDanger: true,
      onConfirm: async () => {
        try {
          if (socketRef.current?.connected) {
            socketRef.current.emit('anon:block_user', { targetAnonymousId })
          } else {
            await blockAnonymousUser(targetAnonymousId)
          }

          setAnonProfile((prev) => ({
            ...prev,
            blockedAnonymousIds: [...(prev?.blockedAnonymousIds || []), targetAnonymousId],
          }))

          if (activeDirectSession && activeDirectSession.partner?.anonymousId === targetAnonymousId) {
            setActiveDirectSession(null)
            setDirectMessages([])
            setMobileTab('rooms')
          }

          handleRemoveChat(targetAnonymousId)
          setOnlineRadarUsers((prev) => prev.filter((u) => u.anonymousId !== targetAnonymousId))
        } catch (err) {
          showAlert(err.message || 'Kullanıcı engellenemedi.', 'Engelleme Hatası')
        }
      },
    })
  }

  // Randomize Alias
  async function handleFastRandomize() {
    try {
      const res = await randomizeAlias()
      setAnonProfile(res)
    } catch (err) {
      console.error(err)
    }
  }

  // Filtered radar users
  const filteredRadarUsers = useMemo(() => {
    if (radarFilter === 'all') return onlineRadarUsers
    return onlineRadarUsers.filter((u) => u.gender === radarFilter)
  }, [onlineRadarUsers, radarFilter])

  const currentAvatar = getAvatarByKey(anonProfile?.avatarKey)

  return (
    <div className={`fixed inset-0 lg:static lg:h-[100dvh] overflow-hidden bg-bg text-text flex flex-col ${mobileTab === 'chat' ? 'pt-0 lg:pt-14' : 'pt-14'} pb-0 sm:pb-2`}>
      {/* 56px Top Fixed Navbar */}
      <LoungeHeader
        activeMenuId={activeMenuId}
        allPendingRoomRequests={allPendingRoomRequests}
        anonProfile={anonProfile}
        currentAvatar={currentAvatar}
        handleAcceptDirectRequest={handleAcceptDirectRequest}
        handleApproveRoomJoinRequest={handleApproveRoomJoinRequest}
        handleFastRandomize={handleFastRandomize}
        handleRejectDirectRequest={handleRejectDirectRequest}
        handleRejectRoomJoinRequest={handleRejectRoomJoinRequest}
        handleToggleQuickMatch={handleToggleQuickMatch}
        incomingDirectRequest={incomingDirectRequest}
        isAuthenticated={isAuthenticated}
        isMatching={isMatching}
        mobileTab={mobileTab}
        onlineRadarUsers={onlineRadarUsers}
        openSelectedChat={openSelectedChat}
        rooms={rooms}
        setActiveMenuId={setActiveMenuId}
        setGateActionLabel={setGateActionLabel}
        setGateModalOpen={setGateModalOpen}
        setProfileModalOpen={setProfileModalOpen}
        setShowExitConfirmModal={setShowExitConfirmModal}
        unreadDirectChats={unreadDirectChats}
        unreadNotificationsCount={unreadNotificationsCount}
      />

      <div className="max-w-7xl mx-auto w-full p-0 sm:px-6 sm:py-2 flex-1 flex flex-col min-h-0">

        {/* Incoming 1-on-1 Request Banner */}
        {incomingDirectRequest && (
          <div className="m-2 sm:m-0 sm:mb-3 rounded-md border border-primary bg-card p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-2xl">✨</span>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-text">
                  <strong>{incomingDirectRequest.alias}</strong>{' '}
                  {t('lounge.banner.wantsToChat', {
                    defaultValue: 'seninle özel 1-e-1 anonim sohbet başlatmak istiyor!',
                  })}
                </p>
                <p className="text-[11px] text-muted">
                  {t('lounge.banner.gender', { defaultValue: 'Cinsiyet' })}:{' '}
                  {incomingDirectRequest.gender === 'female'
                    ? t('lounge.genders.female', { defaultValue: 'Kadın 👩' })
                    : incomingDirectRequest.gender === 'male'
                      ? t('lounge.genders.male', { defaultValue: 'Erkek 👨' })
                      : t('lounge.genders.unspecified', { defaultValue: 'Gizli' })}{' '}
                  • {t('lounge.banner.age', { defaultValue: 'Yaş' })}: {incomingDirectRequest.ageRange}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleRejectDirectRequest}
                className="flex-1 sm:flex-initial rounded-md border border-border bg-secondary px-3.5 py-1.5 text-xs text-text hover:bg-secondary-hover"
              >
                {t('lounge.banner.reject', { defaultValue: 'Reddet' })}
              </button>
              <button
                type="button"
                onClick={handleAcceptDirectRequest}
                className="flex-1 sm:flex-initial rounded-md bg-primary px-4 py-1.5 text-xs font-bold !text-white shadow hover:bg-primary-hover"
              >
                {t('lounge.banner.accept', { defaultValue: 'Kabul Et ve Başla' })}
              </button>
            </div>
          </div>
        )}

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 sm:gap-6 flex-1 min-h-0">
          {/* Left Column: Unified Segmented Panel (Rooms / Radar) */}
          <LoungeSidebar
            activeDirectSession={activeDirectSession}
            activeMenuId={activeMenuId}
            directChats={directChats}
            displayedRooms={displayedRooms}
            filteredRadarUsers={filteredRadarUsers}
            handleDeleteDirectChat={handleDeleteDirectChat}
            handleRequestDirectChat={handleRequestDirectChat}
            handleSelectChatFromList={handleSelectChatFromList}
            handleSelectRoom={handleSelectRoom}
            hasAnyRoomMention={hasAnyRoomMention}
            isAuthenticated={isAuthenticated}
            joinedRoomIds={joinedRoomIds}
            mobileTab={mobileTab}
            mutedRoomIds={mutedRoomIds}
            onlineRadarUsers={onlineRadarUsers}
            promptBlockUser={promptBlockUser}
            radarFilter={radarFilter}
            requireAuth={requireAuth}
            roomFilter={roomFilter}
            roomUnreadMap={roomUnreadMap}
            rooms={rooms}
            selectedRoom={selectedRoom}
            setActiveMenuId={setActiveMenuId}
            setCreateRoomModalOpen={setCreateRoomModalOpen}
            setGateActionLabel={setGateActionLabel}
            setGateModalOpen={setGateModalOpen}
            setMobileTab={setMobileTab}
            setRadarFilter={setRadarFilter}
            setRoomFilter={setRoomFilter}
            setSideTab={setSideTab}
            sideTab={sideTab}
            totalUnreadDirectCount={totalUnreadDirectCount}
            totalUnreadRoomCount={totalUnreadRoomCount}
            typingSessionsMap={typingSessionsMap}
          />

          {/* Right Column: Active Chat Area (Room or 1-on-1 Direct) */}
          <div
            className={`lg:col-span-7 rounded-none sm:rounded-md border-0 sm:border border-border bg-card flex flex-col h-full shadow-none sm:shadow-sm min-h-0 overflow-hidden ${
              mobileTab !== 'chat' ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Chat Header (Mobilde Navbar yerine geçen ana üst bar) */}
            <LoungeChatHeader
              activeDirectSession={activeDirectSession}
              activeMenuId={activeMenuId}
              anonCallState={anonCallState}
              anonProfile={anonProfile}
              handleDeleteDirectChat={handleDeleteDirectChat}
              handleToggleJoinRoom={handleToggleJoinRoom}
              handleToggleMuteRoom={handleToggleMuteRoom}
              handleTriggerRevealModal={handleTriggerRevealModal}
              isPeerTyping={isPeerTyping}
              joinedRoomIds={joinedRoomIds}
              mutedRoomIds={mutedRoomIds}
              myRequestedReveal={myRequestedReveal}
              partnerRequestedReveal={partnerRequestedReveal}
              promptBlockUser={promptBlockUser}
              promptDeleteRoom={promptDeleteRoom}
              revealedUsers={revealedUsers}
              selectedRoom={selectedRoom}
              setActiveMenuId={setActiveMenuId}
              setMembersModalOpen={setMembersModalOpen}
              setMobileTab={setMobileTab}
              startAnonymousCall={startAnonymousCall}
              user={user}
            />

            {/* Incoming Identity Reveal Request Banner */}
            {partnerRequestedReveal && !revealedUsers && !myRequestedReveal && (
              <div className="p-3 bg-emerald-500/10 border-b border-emerald-500/30 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🎭</span>
                  <div>
                    <h4 className="text-xs font-bold text-text">
                      <strong>{activeDirectSession?.partner?.alias}</strong> {t('lounge.reveal.bannerTitle', { alias: '', defaultValue: 'gerçek profilini açmak için davet gönderdi!' })}
                    </h4>
                    <p className="text-[11px] text-muted">
                      {t('lounge.reveal.bannerDesc', { defaultValue: 'Kabul ederseniz iki tarafın da gerçek Nest Social profilleri birbirine görünecektir.' })}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealConfirmModal('accept')}
                  className="rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-bold !text-white shadow hover:bg-emerald-700 active:scale-95 transition-all shrink-0"
                >
                  {t('lounge.actions.confirm', { defaultValue: 'Onayla' })}
                </button>
              </div>
            )}

            {/* Fully Revealed Banner */}
            {revealedUsers && (
              <div className="p-3 bg-secondary border-b border-border flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">🎉</span>
                  <div>
                    <h4 className="text-xs font-bold text-text">
                      {t('lounge.reveal.successTitle', { defaultValue: 'Maskeler Düştü! Gerçek Kimlikler Açıklandı:' })}
                    </h4>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted">
                      <span>
                        {t('lounge.reveal.youAnd', { defaultValue: 'Siz' })} &amp; <strong>@{activeDirectSession?.partner?.anonymousId === revealedUsers.partner1.anonymousId ? revealedUsers.partner1.username : revealedUsers.partner2.username}</strong>
                      </span>
                    </div>
                  </div>
                </div>
                <Link
                  to={`/${lang}/profile`}
                  target="_blank"
                  className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-bold !text-white hover:bg-primary-hover"
                >
                  {t('lounge.reveal.goToProfile', { defaultValue: 'Profiline Git →' })}
                </Link>
              </div>
            )}

            {/* Messages Scroll View */}
            {/* ── Locked Room Screen (private room, user not yet approved) ── */}
            {selectedRoom?.isPrivate && !selectedRoom?.isMember && !activeDirectSession ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
                <div className="size-20 rounded-full bg-purple-500/10 border-2 border-purple-500/30 flex items-center justify-center text-4xl shadow-inner">
                  🔒
                </div>
                <div>
                  <h3 className="text-base font-bold text-text">
                    {t('lounge.rooms.lockedTitle', { defaultValue: 'Bu oda özel' })}
                  </h3>
                  <p className="text-xs text-muted mt-1 max-w-xs">
                    {selectedRoom.isPending
                      ? t('lounge.rooms.pendingDesc', { defaultValue: 'Katılım isteğiniz gönderildi. Oda kurucusunun onayı bekleniyor.' })
                      : t('lounge.rooms.lockedDesc', { defaultValue: 'Bu odanın içeriğini görebilmek için kurucu onayı gereklidir. Katılma isteği gönderin.' })}
                  </p>
                </div>
                {selectedRoom.isPending ? (
                  <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    <div className="size-3 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                    {t('lounge.rooms.pendingBadge', { defaultValue: 'Onay Bekleniyor…' })}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isRequestingJoin}
                    onClick={async () => {
                      if (!isAuthenticated) {
                        setGateActionLabel('Odaya katılmak için giriş yapın')
                        setGateModalOpen(true)
                        return
                      }
                      setIsRequestingJoin(true)
                      try {
                        const roomId = selectedRoom.id
                        if (socketRef.current?.connected) {
                          // Prefer socket so the creator gets an instant real-time notification
                          socketRef.current.emit('anon:request_room_join', { roomId }, (result) => {
                            if (result?.isPending) {
                              setSelectedRoom((prev) => ({ ...prev, isPending: true }))
                              setRooms((prev) =>
                                prev.map((r) => (r.id === roomId ? { ...r, isPending: true } : r)),
                              )
                              showAlert(
                                'Katılma isteğiniz oda kurucusuna iletildi. Onay bekleniyor.',
                                'İstek Gönderildi',
                                'success',
                              )
                            } else if (result?.isMember) {
                              setSelectedRoom((prev) => ({ ...prev, isMember: true, isPending: false }))
                              setRooms((prev) =>
                                prev.map((r) => (r.id === roomId ? { ...r, isMember: true, isPending: false } : r)),
                              )
                            } else if (result?.error) {
                              showAlert(result.error, 'Hata')
                            }
                            setIsRequestingJoin(false)
                          })
                        } else {
                          // HTTP fallback
                          const result = await requestRoomJoin(roomId)
                          if (result?.isPending) {
                            setSelectedRoom((prev) => ({ ...prev, isPending: true }))
                            setRooms((prev) =>
                              prev.map((r) => (r.id === roomId ? { ...r, isPending: true } : r)),
                            )
                            showAlert(
                              'Katılma isteğiniz oda kurucusuna iletildi. Onay bekleniyor.',
                              'İstek Gönderildi',
                              'success',
                            )
                          } else if (result?.isMember) {
                            setSelectedRoom((prev) => ({ ...prev, isMember: true, isPending: false }))
                            setRooms((prev) =>
                              prev.map((r) => (r.id === roomId ? { ...r, isMember: true, isPending: false } : r)),
                            )
                          }
                          setIsRequestingJoin(false)
                        }
                      } catch (err) {
                        showAlert(err.message || 'İstek gönderilemedi.', 'Hata')
                        setIsRequestingJoin(false)
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-purple-600 hover:bg-purple-500 active:scale-95 text-white font-bold text-xs px-6 py-2.5 shadow-md transition-all disabled:opacity-50"
                  >
                    {isRequestingJoin ? (
                      <>
                        <div className="size-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        {t('common.loading', { defaultValue: 'Gönderiliyor…' })}
                      </>
                    ) : (
                      <>
                        <span>🙋</span>
                        {t('lounge.rooms.sendJoinRequest', { defaultValue: 'Katılma İsteği Gönder' })}
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : !selectedRoom && !activeDirectSession ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 text-muted">
                <div className="size-16 rounded-full bg-secondary border border-border flex items-center justify-center text-3xl shadow-xs">
                  💬
                </div>
                <h3 className="text-base font-bold text-text">
                  {t('lounge.rooms.noRoomSelectedTitle', { defaultValue: 'Bir Oda Seçin' })}
                </h3>
                <p className="text-xs text-muted max-w-xs">
                  {t('lounge.rooms.noRoomSelectedDesc', { defaultValue: 'Sohbete katılmak için listeden bir oda seçin veya yeni bir oda oluşturun.' })}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      setGateActionLabel(t('lounge.gateModal.toCreateRoom', { defaultValue: 'Oda oluşturmak için giriş yapın' }))
                      setGateModalOpen(true)
                      return
                    }
                    setCreateRoomModalOpen(true)
                  }}
                  className="mt-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold !text-white shadow hover:bg-primary-hover transition-colors inline-flex items-center gap-1.5"
                >
                  <span>+</span>
                  <span>{t('lounge.actions.newRoom', { defaultValue: 'Yeni Oda Oluştur' })}</span>
                </button>
              </div>
            ) : (
            <LoungeMessageList
              activeDirectSession={activeDirectSession}
              activeMenuId={activeMenuId}
              anonProfile={anonProfile}
              directMessages={directMessages}
              isPeerTyping={isPeerTyping}
              messagesContainerRef={messagesContainerRef}
              messagesEndRef={messagesEndRef}
              promptDeleteMessage={promptDeleteMessage}
              roomMessages={roomMessages}
              setActiveMenuId={setActiveMenuId}
              user={user}
            />
            )}

            {/* Chat Input Bar - hidden when room is locked or no room/session selected */}
            {(activeDirectSession || (selectedRoom && (!selectedRoom?.isPrivate || selectedRoom?.isMember))) && (
            <LoungeComposer
              activeDirectSession={activeDirectSession}
              cancelVoiceRecording={cancelVoiceRecording}
              chatInputRef={chatInputRef}
              clearSelectedImage={clearSelectedImage}
              handleImageSelect={handleImageSelect}
              handleMessageInputChange={handleMessageInputChange}
              handleSendDirectMessage={handleSendDirectMessage}
              handleSendRoomMessage={handleSendRoomMessage}
              imageInputRef={imageInputRef}
              isAuthenticated={isAuthenticated}
              isRecordingVoice={isRecordingVoice}
              isUploadingMedia={isUploadingMedia}
              messageInput={messageInput}
              recordingDuration={recordingDuration}
              selectedImage={selectedImage}
              selectedImagePreview={selectedImagePreview}
              selectedRoom={selectedRoom}
              setGateActionLabel={setGateActionLabel}
              setGateModalOpen={setGateModalOpen}
              setMessageInput={setMessageInput}
              startVoiceRecording={startVoiceRecording}
              stopVoiceRecordingAndSend={stopVoiceRecordingAndSend}
              uploadedMediaItem={uploadedMediaItem}
            />
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnonymousProfileModal
        isOpen={profileModalOpen}
        onClose={() => {
          const currentUserId = user?.id || user?._id
          if (currentUserId) {
            try {
              localStorage.setItem(`nest_anon_profile_configured_${currentUserId}`, 'true')
              localStorage.setItem('nest_anon_disclaimer_accepted', 'true')
            } catch (_) {}
          }
          setProfileModalOpen(false)
        }}
        currentProfile={anonProfile}
        onProfileUpdated={(updated) => {
          const currentUserId = user?.id || user?._id
          if (currentUserId) {
            try {
              localStorage.setItem(`nest_anon_profile_configured_${currentUserId}`, 'true')
              localStorage.setItem('nest_anon_disclaimer_accepted', 'true')
            } catch (_) {}
          }
          setAnonProfile(updated)
          setProfileModalOpen(false)
        }}
      />

      <AnonymousRoomMembersModal
        isOpen={membersModalOpen}
        onClose={() => setMembersModalOpen(false)}
        room={selectedRoom}
        currentUser={user}
        currentAnonProfile={anonProfile}
        socket={socketRef.current}
        onMemberKicked={() => {
          setSelectedRoom((prev) =>
            prev ? { ...prev, activeCount: Math.max(0, (prev.activeCount || 1) - 1) } : prev,
          )
          setRooms((prev) =>
            prev.map((r) =>
              r.id === selectedRoom?.id
                ? { ...r, activeCount: Math.max(0, (r.activeCount || 1) - 1) }
                : r,
            ),
          )
        }}
        onMemberBanned={() => {
          setSelectedRoom((prev) =>
            prev ? { ...prev, activeCount: Math.max(0, (prev.activeCount || 1) - 1) } : prev,
          )
          setRooms((prev) =>
            prev.map((r) =>
              r.id === selectedRoom?.id
                ? { ...r, activeCount: Math.max(0, (r.activeCount || 1) - 1) }
                : r,
            ),
          )
        }}
      />

      <AnonymousRoomCreateModal
        isOpen={createRoomModalOpen}
        onClose={() => setCreateRoomModalOpen(false)}
        onRoomCreated={(newRoom) => {
          setRooms((prev) => [newRoom, ...prev])
          setSelectedRoom(newRoom)
        }}
      />

      <JoinPrivateRoomModal
        isOpen={joinPrivateModalOpen}
        onClose={() => setJoinPrivateModalOpen(false)}
        onRoomJoined={(room) => {
          setRooms((prev) => {
            const exists = prev.some((r) => r.id === room.id)
            return exists ? prev : [room, ...prev]
          })
          setSelectedRoom(room)
          setActiveDirectSession(null)
          setMobileTab('chat')
        }}
      />

      <GuestLoungeGateModal
        isOpen={gateModalOpen}
        onClose={() => setGateModalOpen(false)}
        actionLabel={gateActionLabel}
      />

      <RoomJoinApprovalModal
        isOpen={approvalModalOpen}
        onClose={() => setApprovalModalOpen(false)}
        room={selectedRoom}
        onApprove={async (requesterAnonymousId) => {
          if (!selectedRoom) return
          if (socketRef.current?.connected) {
            socketRef.current.emit('anon:approve_room_join', {
              roomId: selectedRoom.id,
              requesterAnonymousId,
            }, (result) => {
              if (result?.success) {
                setRooms((prev) =>
                  prev.map((r) =>
                    r.id === selectedRoom.id
                      ? { ...r, pendingRequests: result.pendingRequests || [] }
                      : r,
                  ),
                )
                setSelectedRoom((prev) =>
                  prev?.id === selectedRoom.id
                    ? { ...prev, pendingRequests: result.pendingRequests || [] }
                    : prev,
                )
              }
            })
          } else {
            await approveRoomJoin(selectedRoom.id, requesterAnonymousId)
            const refreshed = await getAnonymousRooms()
            const updated = refreshed.find((r) => r.id === selectedRoom.id)
            if (updated) {
              setSelectedRoom(updated)
              setRooms((prev) => prev.map((r) => r.id === updated.id ? updated : r))
            }
          }
        }}
        onReject={async (requesterAnonymousId) => {
          if (!selectedRoom) return
          if (socketRef.current?.connected) {
            socketRef.current.emit('anon:reject_room_join', {
              roomId: selectedRoom.id,
              requesterAnonymousId,
            }, (result) => {
              if (result?.success) {
                setRooms((prev) =>
                  prev.map((r) =>
                    r.id === selectedRoom.id
                      ? { ...r, pendingRequests: result.pendingRequests || [] }
                      : r,
                  ),
                )
                setSelectedRoom((prev) =>
                  prev?.id === selectedRoom.id
                    ? { ...prev, pendingRequests: result.pendingRequests || [] }
                    : prev,
                )
              }
            })
          } else {
            await rejectRoomJoin(selectedRoom.id, requesterAnonymousId)
            const refreshed = await getAnonymousRooms()
            const updated = refreshed.find((r) => r.id === selectedRoom.id)
            if (updated) {
              setSelectedRoom(updated)
              setRooms((prev) => prev.map((r) => r.id === updated.id ? updated : r))
            }
          }
        }}
      />

      {/* 1. Sohbet İsteği Gönderildi Pop-Up Modalı */}
      <SentRequestModal
        sentRequestModal={sentRequestModal}
        onClose={() => setSentRequestModal(null)}
        t={t}
      />


      {/* 3. Kimlik Açma Talebi ve Onayı Pop-Up Modalı */}
      <RevealConfirmModal
        revealConfirmModal={revealConfirmModal}
        activeDirectSession={activeDirectSession}
        onClose={() => setRevealConfirmModal(null)}
        onConfirmReveal={() => {
          setRevealConfirmModal(null)
          executeRequestReveal()
        }}
        t={t}
      />

      {/* 4. Nest Social'e Geri Dönüş Onay Modalı */}
      <ExitConfirmModal
        show={showExitConfirmModal}
        onClose={() => setShowExitConfirmModal(false)}
        onConfirm={() => {
          setShowExitConfirmModal(false)
          navigate(`/${lang}/`)
        }}
        t={t}
      />

      {/* Mesaj Silme, Oda Silme, Engelleme ve Sohbet Bitirme Profesyonel Pop-up Modalı */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <DialogPanel role="alertdialog" onClose={() => setConfirmDialog(null)} aria-label={confirmDialog.title}
            className="relative w-full max-w-sm overflow-hidden rounded-md border border-border bg-card p-5 sm:p-6 text-text shadow-2xl"
          >
            <div className="text-center">
              <div
                className="mx-auto mb-3.5 flex size-12 items-center justify-center rounded-md text-2xl shadow-sm"
                style={{
                  background:
                    confirmDialog.iconBg || 'linear-gradient(135deg, #ef4444, #dc2626)',
                }}
              >
                {confirmDialog.icon || '⚠️'}
              </div>

              <h3 className="text-base sm:text-lg font-bold text-text">
                {confirmDialog.title}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                {confirmDialog.description}
              </p>

              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="flex-1 rounded-md border border-border bg-secondary py-2 text-xs font-semibold text-text hover:bg-secondary-hover transition-colors"
                >
                  {t('common.cancel', { defaultValue: 'Vazgeç' })}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const action = confirmDialog.onConfirm
                    setConfirmDialog(null)
                    if (action) await action()
                  }}
                  className={`flex-1 rounded-md py-2 text-xs font-bold !text-white shadow active:scale-95 transition-all ${
                    confirmDialog.isDanger !== false
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-primary hover:bg-primary-hover'
                  }`}
                >
                  {confirmDialog.confirmText || t('common.confirm', { defaultValue: 'Onayla' })}
                </button>
              </div>
            </div>
          </DialogPanel>
        </div>
      )}

      {/* Giriş Bilgilendirme ve Uyarı Pop-up Modalı */}
      <DisclaimerModal
        show={showDisclaimerModal}
        dontShowAgain={dontShowAgainDisclaimer}
        setDontShowAgain={setDontShowAgainDisclaimer}
        onAccept={() => {
          try {
            localStorage.setItem('nest_anon_disclaimer_accepted', 'true')
          } catch (_) {}
          setShowDisclaimerModal(false)
          const currentUserId = user?.id || user?._id
          const isConfigured = Boolean(
            anonProfile?.hasConfigured ||
              (currentUserId &&
                localStorage.getItem(`nest_anon_profile_configured_${currentUserId}`)),
          )
          if (isAuthenticated && !isConfigured) {
            setProfileModalOpen(true)
          }
        }}
        t={t}
      />

      {/* Üye Olmayan Ziyaretçiler İçin Süre Sonu Modalı */}
      <GuestTimeoutModal
        show={!isAuthenticated && guestTimeoutModalOpen}
        lang={lang}
        navigate={navigate}
        t={t}
      />

      {/* Hidden audio element for receiving WebRTC remote audio stream */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* WebRTC Anonymous Voice Calling: Incoming Call Modal */}
      {anonCallState === 'incoming' && anonCallInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
          <DialogPanel role="alertdialog" dialogOptions={{ closeOnEscape: false, focusContainer: true }} aria-label={anonCallInfo.partnerAlias || 'Call'} className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-primary/40 bg-card p-6 text-text shadow-2xl text-center animate-in zoom-in-95 duration-200">
            <div className="relative mx-auto mb-4 size-20">
              <div
                className="size-20 rounded-2xl flex items-center justify-center text-4xl shadow-xl ring-4 ring-primary/30 animate-pulse"
                style={{
                  background: getAvatarByKey(anonCallInfo.partnerAvatar).bgStyle,
                }}
              >
                {getAvatarByKey(anonCallInfo.partnerAvatar).emoji}
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-2">
              <span className="size-2 rounded-full bg-primary animate-ping" />
              <span>Gölge Modu Sesli Arama</span>
            </div>

            <h3 className="text-xl font-black text-text">
              {anonCallInfo.partnerAlias || 'Gizli Profil'}
            </h3>
            <p className="mt-1 text-xs text-muted">
              Size anonim sesli arama yapıyor...
            </p>

            <div className="mt-6 flex items-center justify-center gap-8">
              {/* Reject Call */}
              <button
                type="button"
                onClick={rejectAnonymousCall}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="size-14 rounded-full bg-destructive text-white flex items-center justify-center shadow-lg group-hover:bg-destructive/90 active:scale-95 transition-all">
                  <CloseIcon className="size-6" />
                </div>
                <span className="text-xs font-medium text-muted group-hover:text-text">Reddet</span>
              </button>

              {/* Accept Call */}
              <button
                type="button"
                onClick={acceptAnonymousCall}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="size-14 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg group-hover:bg-emerald-500 active:scale-95 transition-all animate-bounce">
                  <PhoneIcon className="size-6" />
                </div>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 font-semibold">Cevapla</span>
              </button>
            </div>
          </DialogPanel>
        </div>
      )}

      {/* WebRTC Anonymous Voice Calling: Active / Calling Call Modal */}
      {(anonCallState === 'calling' || anonCallState === 'connected') && anonCallInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-300">
          <DialogPanel dialogOptions={{ closeOnEscape: false, focusContainer: true }} aria-label={anonCallInfo.partnerAlias || 'Call'} className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-card p-6 text-text shadow-2xl text-center animate-in zoom-in-95 duration-200">
            <div className="relative mx-auto mb-4 size-20">
              <div
                className={`size-20 rounded-2xl flex items-center justify-center text-4xl shadow-xl ${
                  anonCallState === 'connected'
                    ? 'ring-4 ring-emerald-500/40'
                    : 'ring-4 ring-primary/30 animate-pulse'
                }`}
                style={{
                  background: getAvatarByKey(anonCallInfo.partnerAvatar).bgStyle,
                }}
              >
                {getAvatarByKey(anonCallInfo.partnerAvatar).emoji}
              </div>
            </div>

            <h3 className="text-xl font-bold text-text">
              {anonCallInfo.partnerAlias || 'Gizli Profil'}
            </h3>

            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-xs font-mono font-medium">
              {anonCallState === 'connected' ? (
                <>
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-emerald-500 font-bold">
                    {Math.floor(callDuration / 60)}:{(callDuration % 60).toString().padStart(2, '0')}
                  </span>
                </>
              ) : (
                <>
                  <span className="size-2 rounded-full bg-amber-500 animate-ping" />
                  <span className="text-muted">Aranıyor...</span>
                </>
              )}
            </div>

            <div className="mt-8 flex items-center justify-center gap-8">
              {/* Mute / Unmute Button */}
              <button
                type="button"
                onClick={toggleCallMute}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div
                  className={`size-12 rounded-full flex items-center justify-center shadow transition-all ${
                    isCallMuted
                      ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                      : 'bg-secondary text-text hover:bg-secondary-hover'
                  }`}
                >
                  <MicrophoneIcon className="size-5" />
                </div>
                <span className="text-xs text-muted">
                  {isCallMuted ? 'Sessiz' : 'Sesi Kapat'}
                </span>
              </button>

              {/* End Call Button */}
              <button
                type="button"
                onClick={() => endAnonymousCall(true)}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="size-14 rounded-full bg-destructive text-white flex items-center justify-center shadow-lg hover:bg-destructive/90 active:scale-95 transition-all">
                  <PhoneIcon className="size-6 rotate-[135deg]" />
                </div>
                <span className="text-xs font-medium text-destructive">Sonlandır</span>
              </button>
            </div>
          </DialogPanel>
        </div>
      )}

      {/* Özel Profesyonel Pop-Up Uyarı Modalı (Tarayıcı alert'leri yerine) */}
      {alertModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setAlertModal(null)}
        >
          <DialogPanel onClose={() => setAlertModal(null)} aria-label={alertModal.title}
            className="relative w-full max-w-sm overflow-hidden rounded-xl border border-border bg-card p-6 text-text shadow-2xl text-center animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`mx-auto mb-3.5 flex size-14 items-center justify-center rounded-2xl text-2xl shadow-md ${
                alertModal.tone === 'error'
                  ? 'bg-destructive/15 text-destructive border border-destructive/20'
                  : alertModal.tone === 'success'
                  ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/20'
                  : 'bg-primary/15 text-primary border border-primary/20'
              }`}
            >
              {alertModal.tone === 'error' ? '⚠️' : alertModal.tone === 'success' ? '✅' : 'ℹ️'}
            </div>

            <h3 className="text-base sm:text-lg font-bold text-text">
              {alertModal.title}
            </h3>

            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted whitespace-pre-line">
              {alertModal.message}
            </p>

            <div className="mt-5">
              <button
                type="button"
                onClick={() => setAlertModal(null)}
                className="w-full rounded-md bg-primary py-2.5 text-xs sm:text-sm font-bold !text-white shadow hover:bg-primary-hover active:scale-95 transition-all"
              >
                {t('common.ok', { defaultValue: 'Tamam' })}
              </button>
            </div>
          </DialogPanel>
        </div>
      )}
    </div>
  )
}
