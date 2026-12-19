import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ActionToast from '../components/feedback/ActionToast.jsx'
import ReportDialog from '../components/feedback/ReportDialog.jsx'
import UserAvatar from '../components/common/UserAvatar.jsx'
import Seo from '../components/seo/Seo.jsx'
import SocialLayout from '../layouts/SocialLayout.jsx'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js'
import MessageComposer from '../features/messages/components/MessageComposer.jsx'
import ChatHeader from '../features/messages/components/ChatHeader.jsx'
import ConversationSidebar from '../features/messages/components/ConversationSidebar.jsx'
import {
  blockConversation,
  deleteMessage,
  getConversationMessages,
  hideConversation,
  markConversationRead,
  sendMessage,
  updateMessage,
  toggleMessageReaction,
} from '../services/messagesService.js'
import { getSocketClient } from '../services/socketClient.js'
import { useMessagesSocket } from '../features/messages/hooks/useMessagesSocket.js'
import {
  appendIncomingMessage,
  appendSentMessage,
  markMessagesRead,
  removeMessage,
  setMessageReactions,
  updateMessageText,
} from '../features/messages/utils/messageListUpdates.js'
import { useAuth } from '../store/AuthContext.jsx'
import { useQueryClient } from '@tanstack/react-query'
import {
  markConversationReadInCache,
  removeConversationFromCache,
  updateConversationsInCache,
  useConversationsQuery,
  useInboxRealtime,
} from '../hooks/queries/useInbox.js'
import { getFullName } from '../utils/social.js'
import { compressImageToFile, formatBytes } from '../utils/imageUpload.js'
import { playMessageNotificationSound } from '../utils/notificationSound.js'
import { useCall } from '../store/CallContext.jsx'
import {
  MESSAGE_IMAGE_MAX_BYTES,
  MESSAGE_VIDEO_MAX_BYTES,
  getConversationPeer,
  findConversationIdForPeer,
  createPreviewItems,
  useIsMobileViewport,
  formatPresence,
} from '../features/messages/utils/messagesHelpers.jsx'
import MediaLightbox from '../features/messages/components/MediaLightbox.jsx'
import MessageBubble from '../features/messages/components/MessageBubble.jsx'

const NO_CONVERSATIONS = []

function MessagesPage() {
  const { lang } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { t } = useTranslation()
  const { isAuthenticated, status, user } = useAuth()
  const isMobileViewport = useIsMobileViewport()
  const imageInputRef = useRef(null)
  const videoInputRef = useRef(null)
  const textareaRef = useRef(null)
  const messagesViewportRef = useRef(null)
  const composerRef = useRef(null)
  const mobileSwipeRef = useRef({
    startX: 0,
    startY: 0,
    tracking: false,
  })
  // The conversation list shares its cache with the header badge (hooks/queries/useInbox.js),
  // so reading, hiding or blocking a conversation updates both at once.
  const queryClient = useQueryClient()
  const conversationsQuery = useConversationsQuery({ enabled: isAuthenticated })
  useInboxRealtime(isAuthenticated)
  const conversationItems = isAuthenticated ? conversationsQuery.data?.conversations : undefined
  const conversationsState = useMemo(
    () => ({
      items: conversationItems || NO_CONVERSATIONS,
      isLoading: isAuthenticated && conversationsQuery.isPending,
      error: conversationsQuery.isError
        ? conversationsQuery.error?.message || t('messages.errors.conversationsLoadFailed')
        : '',
    }),
    [conversationItems, isAuthenticated, conversationsQuery.isPending, conversationsQuery.isError, conversationsQuery.error, t],
  )
  const [activeConversationId, setActiveConversationId] = useState('')
  const [messagesState, setMessagesState] = useState({ items: [], isLoading: false, error: '' })
  const [replyingToMessage, setReplyingToMessage] = useState(null)
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [isLoadingOlderMessages, setIsLoadingOlderMessages] = useState(false)
  const [highlightedMessageId, setHighlightedMessageId] = useState('')
  const [messageDraft, setMessageDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isOptimizingMedia, setIsOptimizingMedia] = useState(false)
  const [messageFiles, setMessageFiles] = useState([])
  const [messagePreviews, setMessagePreviews] = useState([])
  const [sendError, setSendError] = useState('')
  const [reportTarget, setReportTarget] = useState(null)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [messageSearchValue, setMessageSearchValue] = useState('')
  const [showMessageSearch, setShowMessageSearch] = useState(false)
  const [showConversationSearchOverlay, setShowConversationSearchOverlay] = useState(false)
  const [showChatMenu, setShowChatMenu] = useState(false)
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false)
  const [openConversationMenuId, setOpenConversationMenuId] = useState('')
  const [openMessageMenuId, setOpenMessageMenuId] = useState('')
  const [editingMessageId, setEditingMessageId] = useState('')
  const [editingMessageText, setEditingMessageText] = useState('')
  const [isPeerTyping, setIsPeerTyping] = useState(false)
  const [typingUsersMap, setTypingUsersMap] = useState({})
  const typingTimeoutsRef = useRef({})
  const [onlineUserIds, setOnlineUserIds] = useState(new Set())
  const [lastLoginAtMap, setLastLoginAtMap] = useState({})
  const [presenceTick, setPresenceTick] = useState(0)
  const [uploadProgress, setUploadProgress] = useState(0)
  const peerTypingTimeoutRef = useRef(null)
  const myTypingTimeoutRef = useRef(null)
  const isMeTypingRef = useRef(false)
  const lastTypingEmitTimeRef = useRef(0)
  const [toast, setToast] = useState(null)
  const [lightboxMedia, setLightboxMedia] = useState(null)
  const [mobileComposerHeight, setMobileComposerHeight] = useState(60)
  const [mobileKeyboardOffset, setMobileKeyboardOffset] = useState(0)
  const voiceRecorder = useVoiceRecorder({
    onRecorded: (file, duration) => handleSendVoiceMessage(file, duration),
    onError: (reason) =>
      setToast({
        tone: 'error',
        message:
          reason === 'unsupported'
            ? t('messages.voiceRecordingUnsupported')
            : t('messages.microphonePermissionDenied'),
      }),
  })
  const {
    isRecording: isRecordingVoice,
    duration: recordingDuration,
    stop: stopVoiceRecording,
    cancel: cancelVoiceRecording,
  } = voiceRecorder

  useEffect(() => {
    const timer = setInterval(() => {
      setPresenceTick((prev) => prev + 1)
    }, 30000)
    return () => clearInterval(timer)
  }, [])

  const urlRecipientId = searchParams.get('recipientId') || ''
  const urlUsername = searchParams.get('username') || ''
  const urlName = searchParams.get('name') || ''
  const urlAvatarUrl = searchParams.get('avatarUrl') || ''

  const composeTarget = useMemo(() => {
    if (!urlRecipientId && !urlUsername) {
      return null
    }
    return {
      _id: urlRecipientId,
      id: urlRecipientId,
      username: urlUsername,
      fullName: urlName || urlUsername || t('common.unknownUser'),
      firstName: urlName || urlUsername || t('common.unknownUser'),
      avatarUrl: urlAvatarUrl,
    }
  }, [urlRecipientId, urlUsername, urlName, urlAvatarUrl, t])

  const activeConversation = useMemo(
    () =>
      conversationsState.items.find(
        (conversation) => conversation.id === activeConversationId,
      ) || null,
    [activeConversationId, conversationsState.items],
  )

  const activePeer = useMemo(() => {
    return getConversationPeer(activeConversation) || composeTarget
  }, [activeConversation, composeTarget])

  const activePeerId = activePeer?._id?.toString() || activePeer?.id?.toString() || ''
  const activePeerIdRef = useRef(activePeerId)
  useEffect(() => {
    activePeerIdRef.current = activePeerId
  }, [activePeerId])

  const isActivePeerOnline = Boolean(activePeerId && onlineUserIds.has(activePeerId))

  const { callState, startCall } = useCall()

  const handleStartVoiceCall = async () => {
    if (!activePeer) return
    const result = await startCall(activePeer, 'voice', activeConversationId)
    if (!result?.ok) {
      if (result.code === 'VOICE_DISABLED') {
        setToast({
          tone: 'error',
          message: t('calling.voiceDisabled', {
            defaultValue: 'Bu kullanıcı sesli aramaları kabul etmiyor.',
          }),
        })
      } else if (result.code === 'BUSY') {
        setToast({
          tone: 'error',
          message: t('calling.userBusy', {
            defaultValue: 'Kullanıcı şu anda başka bir görüşmede.',
          }),
        })
      } else if (result.code === 'OFFLINE') {
        setToast({
          tone: 'error',
          message: t('calling.userOffline', {
            defaultValue: 'Kullanıcı şu anda çevrimdışı.',
          }),
        })
      } else {
        setToast({
          tone: 'error',
          message: result.message || t('calling.blocked', {
            defaultValue: 'Arama gerçekleştirilemedi.',
          }),
        })
      }
    }
  }

  const handleStartVideoCall = async () => {
    if (!activePeer) return
    const result = await startCall(activePeer, 'video', activeConversationId)
    if (!result?.ok) {
      if (result.code === 'VIDEO_DISABLED') {
        setToast({
          tone: 'error',
          message: t('calling.videoDisabled', {
            defaultValue: 'Bu kullanıcı görüntülü aramaları kabul etmiyor.',
          }),
        })
      } else if (result.code === 'BUSY') {
        setToast({
          tone: 'error',
          message: t('calling.userBusy', {
            defaultValue: 'Kullanıcı şu anda başka bir görüşmede.',
          }),
        })
      } else if (result.code === 'OFFLINE') {
        setToast({
          tone: 'error',
          message: t('calling.userOffline', {
            defaultValue: 'Kullanıcı şu anda çevrimdışı.',
          }),
        })
      } else {
        setToast({
          tone: 'error',
          message: result.message || t('calling.blocked', {
            defaultValue: 'Arama gerçekleştirilemedi.',
          }),
        })
      }
    }
  }

  useEffect(
    () => () => {
      messagePreviews.forEach((item) => URL.revokeObjectURL(item.url))
    },
    [messagePreviews],
  )

  useEffect(() => {
    if (!isMobileViewport) {
      setMobileKeyboardOffset(0)
      return undefined
    }

    const visualViewport = window.visualViewport

    function updateMobileViewportMetrics() {
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0)
      }
      const layoutHeight = window.innerHeight
      const visibleHeight = visualViewport?.height ?? layoutHeight
      const offsetTop = visualViewport?.offsetTop ?? 0
      const keyboardOffset = Math.max(0, layoutHeight - visibleHeight - offsetTop)

      setMobileKeyboardOffset(keyboardOffset)
    }

    updateMobileViewportMetrics()

    visualViewport?.addEventListener('resize', updateMobileViewportMetrics)
    visualViewport?.addEventListener('scroll', updateMobileViewportMetrics)
    window.addEventListener('resize', updateMobileViewportMetrics)

    return () => {
      visualViewport?.removeEventListener('resize', updateMobileViewportMetrics)
      visualViewport?.removeEventListener('scroll', updateMobileViewportMetrics)
      window.removeEventListener('resize', updateMobileViewportMetrics)
    }
  }, [isMobileViewport])

  useEffect(() => {
    if (!isMobileViewport) {
      setMobileComposerHeight(60)
      return undefined
    }

    const composerElement = composerRef.current

    if (!composerElement) {
      return undefined
    }

    function updateComposerHeight() {
      setMobileComposerHeight(composerElement.getBoundingClientRect().height)
    }

    updateComposerHeight()

    const resizeObserver = new ResizeObserver(updateComposerHeight)
    resizeObserver.observe(composerElement)

    return () => {
      resizeObserver.disconnect()
    }
  }, [isMobileViewport, sendError, isOptimizingMedia, isSending, uploadProgress, messagePreviews.length])

  useEffect(() => {
    if (composeTarget) {
      const matchedId = findConversationIdForPeer(conversationsState.items, composeTarget)
      if (matchedId) {
        setActiveConversationId(matchedId)
      } else {
        setActiveConversationId('')
      }
      if (isMobileViewport) {
        setMobileChatOpen(true)
      }
      return
    }

    if (!isMobileViewport && conversationsState.items.length && !activeConversationId) {
      setActiveConversationId(conversationsState.items[0].id)
    }
  }, [conversationsState.items, composeTarget, isMobileViewport, activeConversationId])

  useEffect(() => {
    if (!isMobileViewport) {
      setMobileChatOpen(Boolean(activeConversationId || composeTarget))
    }
  }, [activeConversationId, composeTarget, isMobileViewport])

  useEffect(() => {
    if (!activeConversationId || !isAuthenticated) {
      setMessagesState({ items: [], isLoading: false, error: '' })
      setHasMoreMessages(false)
      setReplyingToMessage(null)
      return
    }

    let cancelled = false

    async function loadMessages() {
      setMessagesState((currentState) => ({ ...currentState, isLoading: true, error: '' }))
      setReplyingToMessage(null)

      try {
        const payload = await getConversationMessages(activeConversationId, 50)

        if (cancelled) {
          return
        }

        setMessagesState({ items: payload.messages, isLoading: false, error: '' })
        setHasMoreMessages(Boolean(payload.hasMore))
        if (typeof document !== 'undefined' && document.hasFocus() && !document.hidden) {
          await markConversationRead(activeConversationId)
          markConversationReadInCache(queryClient, activeConversationId)
        }
      } catch (error) {
        if (cancelled) {
          return
        }

        setMessagesState({
          items: [],
          isLoading: false,
          error: error.message || t('messages.errors.messagesLoadFailed'),
        })
        setHasMoreMessages(false)
      }
    }

    loadMessages()

    return () => {
      cancelled = true
    }
  }, [activeConversationId, isAuthenticated, queryClient, t])

  async function handleLoadOlderMessages() {
    if (isLoadingOlderMessages || !hasMoreMessages || !messagesState.items.length || !activeConversationId) {
      return
    }

    const oldestMessage = messagesState.items[0]
    const oldestId = oldestMessage._id || oldestMessage.id

    const viewport = messagesViewportRef.current
    const prevScrollHeight = viewport ? viewport.scrollHeight : 0
    const prevScrollTop = viewport ? viewport.scrollTop : 0

    setIsLoadingOlderMessages(true)

    try {
      const payload = await getConversationMessages(activeConversationId, 50, oldestId)

      setMessagesState((currentState) => ({
        ...currentState,
        items: [...payload.messages, ...currentState.items],
      }))
      setHasMoreMessages(Boolean(payload.hasMore))

      if (viewport) {
        window.requestAnimationFrame(() => {
          const newScrollHeight = viewport.scrollHeight
          viewport.scrollTop = newScrollHeight - prevScrollHeight + prevScrollTop
        })
      }
    } catch {
      // Best-effort
    } finally {
      setIsLoadingOlderMessages(false)
    }
  }

  function handleMessagesScroll(event) {
    const { scrollTop } = event.currentTarget
    if (scrollTop < 80 && hasMoreMessages && !isLoadingOlderMessages) {
      handleLoadOlderMessages()
    }
  }

  function handleStartReply(message) {
    setReplyingToMessage(message)
    setOpenMessageMenuId('')
    textareaRef.current?.focus()
  }

  function handleCancelReply() {
    setReplyingToMessage(null)
  }

  function handleScrollToMessage(targetMessageId) {
    if (!targetMessageId) return
    const el = document.getElementById(`msg-${targetMessageId}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setHighlightedMessageId(targetMessageId)
      setTimeout(() => setHighlightedMessageId(''), 2000)
    }
  }

  function clearTypingUser(typingUserId) {
    if (typingTimeoutsRef.current[typingUserId]) {
      clearTimeout(typingTimeoutsRef.current[typingUserId])
      delete typingTimeoutsRef.current[typingUserId]
    }
    setTypingUsersMap((prev) => {
      if (!prev[typingUserId]) return prev
      const next = { ...prev }
      delete next[typingUserId]
      return next
    })
    if (typingUserId === activePeerIdRef.current) {
      setIsPeerTyping(false)
    }
  }

  useMessagesSocket(isAuthenticated, {
    async onNewMessage(message) {
      const senderId = message?.sender?._id?.toString() || message?.sender?.toString() || ''
      if (senderId) {
        clearTypingUser(senderId)
      }

      if (message.conversationId !== activeConversationId) {
        return
      }

      setMessagesState((currentState) => appendIncomingMessage(currentState, message))

      if (message.recipient === user?.id || (user?.id && message.sender !== user.id)) {
        playMessageNotificationSound()
        if (typeof document !== 'undefined' && document.hasFocus() && !document.hidden) {
          await markConversationRead(message.conversationId)
          markConversationReadInCache(queryClient, message.conversationId)
        }
      }
    },
    onMessagesRead: (payload) => setMessagesState((currentState) => markMessagesRead(currentState, payload)),
    onMessageUpdated: (payload) => setMessagesState((currentState) => updateMessageText(currentState, payload)),
    onMessageDeleted: (payload) => setMessagesState((currentState) => removeMessage(currentState, payload)),
    onMessageReaction(payload) {
      if (!payload?.messageId) return
      setMessagesState((currentState) => setMessageReactions(currentState, payload))
    },
    onTypingStart(payload) {
      if (!payload?.userId) return
      const typingUserId = payload.userId.toString()

      setTypingUsersMap((prev) => ({ ...prev, [typingUserId]: true }))
      if (typingTimeoutsRef.current[typingUserId]) {
        clearTimeout(typingTimeoutsRef.current[typingUserId])
      }
      typingTimeoutsRef.current[typingUserId] = setTimeout(() => clearTypingUser(typingUserId), 4500)

      if (typingUserId === activePeerIdRef.current) {
        setIsPeerTyping(true)
      }
    },
    onTypingStop(payload) {
      if (!payload?.userId) return
      clearTypingUser(payload.userId.toString())
    },
    onUsersOnline(userIds) {
      if (Array.isArray(userIds)) {
        setOnlineUserIds(new Set(userIds.map((id) => id.toString())))
      }
    },
    onUserStatus(payload) {
      if (!payload?.userId) return
      const id = payload.userId.toString()
      setOnlineUserIds((prev) => {
        const next = new Set(prev)
        if (payload.isOnline) {
          next.add(id)
        } else {
          next.delete(id)
        }
        return next
      })
      if (!payload.isOnline && payload.lastLoginAt) {
        setLastLoginAtMap((prev) => ({ ...prev, [id]: payload.lastLoginAt }))
      }
    },
    onDisconnect() {
      Object.values(typingTimeoutsRef.current).forEach((timeoutId) => clearTimeout(timeoutId))
      typingTimeoutsRef.current = {}
    },
  })

  useEffect(() => {
    scrollMessagesToBottom()
  }, [messagesState.items, isPeerTyping])

  useEffect(() => {
    if (!isMobileViewport) {
      return
    }

    scrollMessagesToBottom()
  }, [isMobileViewport, mobileKeyboardOffset, mobileComposerHeight])

  useEffect(() => {
    const textarea = textareaRef.current

    if (!textarea) {
      return
    }

    textarea.style.height = '0px'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 140)}px`
    textarea.style.overflowY = textarea.scrollHeight > 140 ? 'auto' : 'hidden'
  }, [messageDraft])

  useEffect(() => {
    setMessageSearchValue('')
    setShowMessageSearch(false)
    setShowConversationSearchOverlay(false)
    setShowChatMenu(false)
    setShowAttachmentMenu(false)
    setOpenConversationMenuId('')
    setOpenMessageMenuId('')
    setEditingMessageId('')
    setEditingMessageText('')
    setReplyingToMessage(null)
    setHighlightedMessageId('')
    setIsPeerTyping(false)
    isMeTypingRef.current = false
    cancelVoiceRecording()
    if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
    if (myTypingTimeoutRef.current) clearTimeout(myTypingTimeoutRef.current)
  }, [activeConversationId, cancelVoiceRecording])

  useEffect(() => {
    if (!activeConversationId || !isAuthenticated) {
      return undefined
    }

    async function handleWindowFocus() {
      if (typeof document !== 'undefined' && document.hasFocus() && !document.hidden) {
        try {
          await markConversationRead(activeConversationId)
          markConversationReadInCache(queryClient, activeConversationId)
        } catch {
          // Best-effort
        }
      }
    }

    window.addEventListener('focus', handleWindowFocus)
    document.addEventListener('visibilitychange', handleWindowFocus)

    return () => {
      window.removeEventListener('focus', handleWindowFocus)
      document.removeEventListener('visibilitychange', handleWindowFocus)
    }
  }, [activeConversationId, isAuthenticated, queryClient])

  useEffect(() => {
    if (!toast?.message) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      setToast(null)
    }, 2400)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [toast])

  useEffect(() => {
    function handlePointerDown(event) {
      const target = event.target

      if (!(target instanceof Element)) {
        return
      }

      if (!target.closest('[data-message-menu-shell="true"]')) {
        setOpenMessageMenuId('')
      }

      if (!target.closest('[data-conversation-menu-shell="true"]')) {
        setOpenConversationMenuId('')
      }

      if (!target.closest('[data-attachment-menu-shell="true"]')) {
        setShowAttachmentMenu(false)
      }

      if (!target.closest('[data-conversation-search-shell="true"]')) {
        setShowConversationSearchOverlay(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [])

  const filteredConversations = useMemo(() => {
    const query = searchValue.trim().toLowerCase()

    if (!query) {
      return conversationsState.items
    }

    return conversationsState.items.filter((conversation) => {
      const peer = getConversationPeer(conversation)
      const text = `${getFullName(peer)} ${peer?.username || ''} ${conversation.lastMessagePreview || ''}`.toLowerCase()
      return text.includes(query)
    })
  }, [conversationsState.items, searchValue])
  const totalUnreadCount = useMemo(
    () =>
      conversationsState.items.reduce(
        (count, conversation) => count + (conversation.unreadCount || 0),
        0,
      ),
    [conversationsState.items],
  )

  const shouldShowMobileChat = !isMobileViewport || mobileChatOpen || Boolean(composeTarget)
  const activePeerLastLoginAt =
    (activePeerId && lastLoginAtMap[activePeerId]) || activePeer?.lastLoginAt || null
  const activePresenceLabel = useMemo(() => {
    void presenceTick
    if (isActivePeerOnline) {
      return t('messages.presence.online', { defaultValue: 'Çevrimiçi' })
    }
    return formatPresence(activePeerLastLoginAt, t, lang)
  }, [isActivePeerOnline, activePeerLastLoginAt, presenceTick, t, lang])
  const filteredMessages = useMemo(() => {
    const query = messageSearchValue.trim().toLowerCase()

    if (!query) {
      return messagesState.items
    }

    return messagesState.items.filter((message) => {
      const haystack = `${message.text || ''}`.toLowerCase()
      return haystack.includes(query)
    })
  }, [messageSearchValue, messagesState.items])
  const matchedMessagesCount = filteredMessages.length

  function scrollMessagesToBottom() {
    const viewport = messagesViewportRef.current

    if (!viewport) {
      return
    }

    window.requestAnimationFrame(() => {
      viewport.scrollTop = viewport.scrollHeight

      window.requestAnimationFrame(() => {
        viewport.scrollTop = viewport.scrollHeight
      })
    })
  }

  function replaceMessageFiles(nextFiles) {
    messagePreviews.forEach((item) => URL.revokeObjectURL(item.url))
    setMessageFiles(nextFiles)
    setMessagePreviews(createPreviewItems(nextFiles))
  }

  function upsertConversationAfterSend(messageItem) {
    const normalizedConversationId = messageItem.conversationId || messageItem.conversation || activeConversationId || ''
    const sentAt = messageItem.createdAt || new Date().toISOString()
    const sentPreview = messageItem.text?.trim() || (messageItem.media?.length ? t('messages.mediaPreview') : t('messages.noMessagesYet'))

    updateConversationsInCache(queryClient, (items) => {
      const existingIndex = items.findIndex((conversation) => {
        if (normalizedConversationId && conversation.id === normalizedConversationId) {
          return true
        }

        const peer = getConversationPeer(conversation)
        return (
          (activePeer?._id && peer?._id?.toString?.() === activePeer._id?.toString?.()) ||
          (activePeer?.id && peer?._id?.toString?.() === activePeer.id?.toString?.()) ||
          (activePeer?.username && peer?.username === activePeer.username)
        )
      })

      if (existingIndex === -1) {
        return items
      }

      const nextItems = [...items]
      const matchedConversation = nextItems[existingIndex]

      nextItems[existingIndex] = {
        ...matchedConversation,
        id: normalizedConversationId || matchedConversation.id,
        lastMessageAt: sentAt,
        lastMessagePreview: sentPreview,
      }

      const [updatedConversation] = nextItems.splice(existingIndex, 1)
      nextItems.unshift(updatedConversation)

      return nextItems
    })

    if (normalizedConversationId) {
      setActiveConversationId(normalizedConversationId)
    }

    if (searchParams.get('recipientId') || searchParams.get('username')) {
      navigate(`/${lang}/messages`, { replace: true })
    }
  }

  function openConversation(conversationId) {
    if (searchParams.get('recipientId') || searchParams.get('username')) {
      navigate(`/${lang}/messages`, { replace: true })
    }
    setActiveConversationId(conversationId)
    if (isMobileViewport) {
      setMobileChatOpen(true)
    }
  }

  function handleBackToInbox() {
    if (searchParams.get('recipientId') || searchParams.get('username')) {
      navigate(`/${lang}/messages`, { replace: true })
    }
    setMobileChatOpen(false)
    setActiveConversationId('')
    setMessagesState({ items: [], isLoading: false, error: '' })
  }

  function handleMobileTouchStart(event) {
    if (!isMobileViewport) {
      return
    }

    const touch = event.touches?.[0]

    if (!touch) {
      return
    }

    mobileSwipeRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      tracking: touch.clientX <= 28,
    }
  }

  function handleMobileTouchEnd(event) {
    if (!isMobileViewport || !mobileSwipeRef.current.tracking) {
      return
    }

    const touch = event.changedTouches?.[0]

    if (!touch) {
      return
    }

    const deltaX = touch.clientX - mobileSwipeRef.current.startX
    const deltaY = Math.abs(touch.clientY - mobileSwipeRef.current.startY)

    if (deltaX > 84 && deltaY < 40) {
      handleBackToInbox()
    }

    mobileSwipeRef.current.tracking = false
  }

  async function handleSelectImages(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''

    if (!files.length) {
      return
    }

    if (messageFiles.some((file) => file.type.startsWith('video/'))) {
      setSendError(t('messages.errors.mediaLimitMixed'))
      return
    }

    if (files.some((file) => !file.type.startsWith('image/'))) {
      setSendError(t('messages.errors.imageOnly'))
      return
    }

    if (messageFiles.length + files.length > 4) {
      setSendError(t('messages.errors.imageLimit'))
      return
    }

    setIsOptimizingMedia(true)
    setSendError('')

    try {
      const optimizedFiles = await Promise.all(
        files.map((file) =>
          compressImageToFile(file, {
            maxWidth: 1200,
            maxHeight: 1200,
            quality: 0.72,
            type: 'image/webp',
            maxBytes: MESSAGE_IMAGE_MAX_BYTES,
            fileNamePrefix: 'message',
          }),
        ),
      )

      replaceMessageFiles([...messageFiles, ...optimizedFiles])
    } catch (error) {
      setSendError(error.message || t('messages.errors.imageOptimizeFailed'))
    } finally {
      setIsOptimizingMedia(false)
    }
  }

  function handleSelectVideo(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''

    if (!files.length) {
      return
    }

    const [videoFile] = files

    if (!videoFile.type.startsWith('video/')) {
      setSendError(t('messages.errors.videoOnly'))
      return
    }

    if (videoFile.size > MESSAGE_VIDEO_MAX_BYTES) {
      setSendError(t('messages.errors.videoTooLarge', { maxSize: formatBytes(MESSAGE_VIDEO_MAX_BYTES) }))
      return
    }

    if (messageFiles.length) {
      setSendError(t('messages.errors.removeMediaBeforeVideo'))
      return
    }

    setSendError('')
    replaceMessageFiles([videoFile])
  }

  function removePreview(previewId) {
    const nextFiles = messageFiles.filter(
      (file) => `${file.name}-${file.lastModified}` !== previewId,
    )

    setSendError('')
    replaceMessageFiles(nextFiles)
  }

  async function handleCopyMessage(message) {
    try {
      if (!message.text?.trim()) {
        setToast({ tone: 'error', message: t('messages.errors.noTextToCopy') })
        return
      }

      await navigator.clipboard.writeText(message.text)
      setToast({ tone: 'success', message: t('messages.copySuccess') })
      setOpenMessageMenuId('')
    } catch {
      setToast({ tone: 'error', message: t('messages.errors.copyFailed') })
    }
  }

  function handleStartEditMessage(message) {
    setEditingMessageId(message._id || message.id)
    setEditingMessageText(message.text || '')
    setOpenMessageMenuId('')
  }

  function handleCancelEditMessage() {
    setEditingMessageId('')
    setEditingMessageText('')
  }

  async function handleSaveEditedMessage(message) {
    const messageId = message._id || message.id
    const nextText = editingMessageText.trim()

    if (!nextText) {
      setToast({ tone: 'error', message: t('messages.errors.emptyMessage') })
      return
    }

    try {
      const response = await updateMessage(messageId, { text: nextText })

      setMessagesState((currentState) => ({
        ...currentState,
        items: currentState.items.map((item) =>
          (item._id || item.id) === messageId
            ? { ...item, text: response.messageItem.text }
            : item,
        ),
      }))

      setEditingMessageId('')
      setEditingMessageText('')
      setToast({ tone: 'success', message: t('messages.updateSuccess') })
    } catch (error) {
      setToast({ tone: 'error', message: error.message || t('messages.errors.updateFailed') })
    }
  }

  async function handleDeleteMessage(message) {
    const messageId = message._id || message.id

    try {
      await deleteMessage(messageId)
      setMessagesState((currentState) => ({
        ...currentState,
        items: currentState.items.filter((item) => (item._id || item.id) !== messageId),
      }))
      setOpenMessageMenuId('')
      if (editingMessageId === messageId) {
        setEditingMessageId('')
        setEditingMessageText('')
      }
      setToast({ tone: 'success', message: t('messages.deleteSuccess') })
    } catch (error) {
      setToast({ tone: 'error', message: error.message || t('messages.errors.deleteFailed') })
    }
  }

  async function handleMarkConversationRead(conversationId) {
    try {
      await markConversationRead(conversationId)
      markConversationReadInCache(queryClient, conversationId)
      setOpenConversationMenuId('')
      setToast({ tone: 'success', message: t('messages.markReadSuccess') })
    } catch (error) {
      setToast({ tone: 'error', message: error.message || t('messages.errors.actionFailed') })
    }
  }

  async function handleHideConversation(conversationId) {
    try {
      await hideConversation(conversationId)
      removeConversationFromCache(queryClient, conversationId)
      if (activeConversationId === conversationId) {
        setActiveConversationId('')
        setMessagesState({ items: [], isLoading: false, error: '' })
      }
      setOpenConversationMenuId('')
      setToast({ tone: 'success', message: t('messages.hideConversationSuccess') })
    } catch (error) {
      setToast({ tone: 'error', message: error.message || t('messages.errors.hideConversationFailed') })
    }
  }

  async function handleBlockConversation(conversationId) {
    try {
      await blockConversation(conversationId)
      removeConversationFromCache(queryClient, conversationId)
      if (activeConversationId === conversationId) {
        setActiveConversationId('')
        setMessagesState({ items: [], isLoading: false, error: '' })
      }
      setOpenConversationMenuId('')
      setToast({ tone: 'success', message: t('messages.blockSuccess') })
    } catch (error) {
      setToast({ tone: 'error', message: error.message || t('messages.errors.blockFailed') })
    }
  }

  function handleDraftChange(event) {
    const value = event.target.value
    setMessageDraft(value)

    const activePeerId = activePeer?._id || activePeer?.id
    if (!activePeerId || !isAuthenticated) {
      return
    }

    const socket = getSocketClient()

    if (value.length === 0) {
      if (isMeTypingRef.current) {
        isMeTypingRef.current = false
        socket.emit('typing:stop', {
          recipientId: activePeerId,
          conversationId: activeConversationId || null,
        })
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
      socket.emit('typing:start', {
        recipientId: activePeerId,
        conversationId: activeConversationId || null,
      })
    }

    if (myTypingTimeoutRef.current) {
      clearTimeout(myTypingTimeoutRef.current)
    }

    myTypingTimeoutRef.current = setTimeout(() => {
      isMeTypingRef.current = false
      socket.emit('typing:stop', {
        recipientId: activePeerId,
        conversationId: activeConversationId || null,
      })
    }, 3000)
  }

  function startVoiceRecording() {
    if (isRecordingVoice || isSending || isOptimizingMedia || !activePeer) {
      return
    }
    voiceRecorder.start()
  }

  async function handleSendVoiceMessage(file, duration) {
    if (!activePeerId) return

    setIsSending(true)
    setSendError('')
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.set('recipientId', activePeerId)
      formData.set('text', '')
      formData.set('durationSeconds', String(duration))
      formData.append('media', file)

      if (replyingToMessage) {
        formData.set('replyToId', replyingToMessage._id || replyingToMessage.id)
      }

      const response = await sendMessage(formData, (progress) => {
        setUploadProgress(progress)
      })

      const sentMessage = response.messageItem
      setMessagesState((currentState) =>
        appendSentMessage(currentState, {
          _id: sentMessage.id || sentMessage._id,
          conversation: sentMessage.conversationId || sentMessage.conversation,
          sender: sentMessage.sender,
          recipient: sentMessage.recipient,
          text: sentMessage.text,
          media: sentMessage.media || [],
          replyTo: sentMessage.replyTo || null,
          createdAt: sentMessage.createdAt,
          readAt: sentMessage.readAt || null,
        }),
      )

      setReplyingToMessage(null)
      upsertConversationAfterSend(sentMessage)
      setIsSending(false)
      setUploadProgress(0)

      if (isMobileViewport) {
        window.requestAnimationFrame(() => {
          scrollMessagesToBottom()
        })
      }
    } catch (error) {
      setSendError(error.message || t('messages.errors.sendFailed'))
      setIsSending(false)
      setUploadProgress(0)
    }
  }

  async function handleSendMessage() {
    if (isOptimizingMedia || isSending) {
      return
    }

    const trimmedMessage = messageDraft.trim()
    const activePeerId = activePeer?._id || activePeer?.id

    if (!activePeerId || (!trimmedMessage && !messageFiles.length)) {
      return
    }

    if (myTypingTimeoutRef.current) {
      clearTimeout(myTypingTimeoutRef.current)
    }
    if (isMeTypingRef.current) {
      isMeTypingRef.current = false
      const socket = getSocketClient()
      socket.emit('typing:stop', {
        recipientId: activePeerId,
        conversationId: activeConversationId || null,
      })
    }

    setIsSending(true)
    setSendError('')

    const replyToId = replyingToMessage ? (replyingToMessage._id || replyingToMessage.id) : null

    try {
      let payloadBody = { recipientId: activePeerId, text: trimmedMessage, media: [], replyToId }

      if (messageFiles.length) {
        const formData = new FormData()
        formData.set('recipientId', activePeerId)
        formData.set('text', trimmedMessage)
        if (replyToId) {
          formData.set('replyToId', replyToId)
        }
        messageFiles.forEach((file) => {
          formData.append('media', file)
        })
        payloadBody = formData
      }

      if (messageFiles.length) {
        setUploadProgress(0)
      }

      const response = await sendMessage(payloadBody, (percent) => {
        setUploadProgress(percent)
      })
      const payload = response.messageItem

      setMessagesState((currentState) =>
        appendSentMessage(currentState, {
          _id: payload.id || payload._id,
          conversation: payload.conversationId || payload.conversation,
          sender: payload.sender,
          recipient: payload.recipient,
          text: payload.text,
          media: payload.media || [],
          replyTo: payload.replyTo || null,
          createdAt: payload.createdAt,
          readAt: payload.readAt || null,
        }),
      )

      setMessageDraft('')
      setReplyingToMessage(null)
      replaceMessageFiles([])
      upsertConversationAfterSend(payload)
      setUploadProgress(0)
      setIsSending(false)

      if (isMobileViewport) {
        window.requestAnimationFrame(() => {
          textareaRef.current?.focus({ preventScroll: true })
          scrollMessagesToBottom()
        })
      }
    } catch (error) {
      setSendError(error.message || t('messages.errors.sendFailed'))
      setUploadProgress(0)
      setIsSending(false)
    }
  }

  async function handleToggleReaction(messageId, emoji) {
    if (!messageId || !emoji || !user?.id) return

    // Optimistic UI update
    setMessagesState((currentState) => ({
      ...currentState,
      items: currentState.items.map((item) => {
        const itemId = item._id || item.id
        if (itemId?.toString() === messageId.toString()) {
          const currentReactions = Array.isArray(item.reactions) ? [...item.reactions] : []
          const existingIdx = currentReactions.findIndex(
            (r) => String(r.user?._id || r.user) === String(user.id),
          )

          if (existingIdx > -1) {
            if (currentReactions[existingIdx].emoji === emoji) {
              currentReactions.splice(existingIdx, 1)
            } else {
              currentReactions[existingIdx] = {
                ...currentReactions[existingIdx],
                emoji,
              }
            }
          } else {
            currentReactions.push({
              user: user.id,
              emoji,
            })
          }

          return {
            ...item,
            reactions: currentReactions,
          }
        }
        return item
      }),
    }))

    try {
      await toggleMessageReaction(messageId, emoji)
    } catch (error) {
      console.error('Failed to toggle reaction:', error)
    }
  }

  function handleMessageKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSendMessage()
    }
  }

  function handleNavigateLightbox(step) {
    setLightboxMedia((current) => {
      if (!current?.items?.length) {
        return current
      }

      const itemCount = current.items.length
      const nextIndex =
        typeof step === 'number' && Math.abs(step) === 1
          ? (current.index + step + itemCount) % itemCount
          : Math.max(0, Math.min(itemCount - 1, current.index + step))

      return {
        ...current,
        index: nextIndex,
      }
    })
  }

  const mobileMessagesViewportStyle = isMobileViewport
    ? { paddingBottom: `${mobileComposerHeight + mobileKeyboardOffset + 32}px` }
    : { paddingBottom: '24px' }

  const mobileComposerStyle = isMobileViewport
    ? {
        bottom: `${mobileKeyboardOffset}px`,
        paddingBottom: 'max(env(safe-area-inset-bottom), 0px)',
      }
    : undefined

  if (status === 'loading') {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to={`/${lang}/login`} replace />
  }

  return (
    <>
      <Seo
        title={t('messages.seoTitle')}
        description={t('messages.seoDescription')}
      />

      <SocialLayout
        pageTitle={t('nav.messages')}
        activeKey="messages"
        showDesktopPageHeader={false}
        initialSidebarOpen={false}
        desktopSidebarMode="drawer"
        fixedViewport
        hideMobileBottomBar={isMobileViewport && shouldShowMobileChat}
        mainClassName="h-full"
        mobileBleed
        mobileFlushTop
        hideHeaderOnMobile
        // The floating AI button would sit on top of the message send button.
        hideAiLauncher
      >
        <section className="h-full min-h-0 overflow-hidden border-y border-border bg-card shadow-sm md:rounded-lg md:border md:shadow-sm">
          <div className="grid h-full min-h-0 md:grid-cols-[340px_minmax(0,1fr)]">
            {(!isMobileViewport || !shouldShowMobileChat) ? (
              <ConversationSidebar
                activeConversationId={activeConversationId}
                conversationsState={conversationsState}
                filteredConversations={filteredConversations}
                handleBlockConversation={handleBlockConversation}
                handleHideConversation={handleHideConversation}
                handleMarkConversationRead={handleMarkConversationRead}
                isMobileViewport={isMobileViewport}
                navigate={navigate}
                onlineUserIds={onlineUserIds}
                openConversation={openConversation}
                openConversationMenuId={openConversationMenuId}
                searchValue={searchValue}
                setOpenConversationMenuId={setOpenConversationMenuId}
                setSearchValue={setSearchValue}
                setShowConversationSearchOverlay={setShowConversationSearchOverlay}
                shouldShowMobileChat={shouldShowMobileChat}
                showConversationSearchOverlay={showConversationSearchOverlay}
                totalUnreadCount={totalUnreadCount}
                typingUsersMap={typingUsersMap}
              />
            ) : null}

            {shouldShowMobileChat ? (
              <div
                className="flex h-full min-h-0 flex-col overflow-hidden bg-bg"
                onTouchStart={handleMobileTouchStart}
                onTouchEnd={handleMobileTouchEnd}
              >
                <ChatHeader
                  activeConversation={activeConversation}
                  activeConversationId={activeConversationId}
                  activePeer={activePeer}
                  activePresenceLabel={activePresenceLabel}
                  callState={callState}
                  handleBackToInbox={handleBackToInbox}
                  handleBlockConversation={handleBlockConversation}
                  handleHideConversation={handleHideConversation}
                  handleMarkConversationRead={handleMarkConversationRead}
                  handleStartVideoCall={handleStartVideoCall}
                  handleStartVoiceCall={handleStartVoiceCall}
                  isActivePeerOnline={isActivePeerOnline}
                  isMobileViewport={isMobileViewport}
                  isPeerTyping={isPeerTyping}
                  lang={lang}
                  matchedMessagesCount={matchedMessagesCount}
                  messageSearchValue={messageSearchValue}
                  setMessageSearchValue={setMessageSearchValue}
                  setShowChatMenu={setShowChatMenu}
                  setShowMessageSearch={setShowMessageSearch}
                  showChatMenu={showChatMenu}
                  showMessageSearch={showMessageSearch}
                />

                <div
                  ref={messagesViewportRef}
                  onScroll={handleMessagesScroll}
                  className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 ${isMobileViewport ? 'pb-4' : ''}`}
                  style={mobileMessagesViewportStyle}
                >
                  {hasMoreMessages ? (
                    <div className="flex justify-center pb-3">
                      <button
                        type="button"
                        onClick={handleLoadOlderMessages}
                        disabled={isLoadingOlderMessages}
                        className="rounded-full border border-border bg-secondary px-4 py-1.5 text-xs font-medium text-muted transition hover:bg-card hover:text-text disabled:opacity-50"
                      >
                        {isLoadingOlderMessages
                          ? t('messages.loadingOlderMessages')
                          : t('messages.loadOlderMessages')}
                      </button>
                    </div>
                  ) : null}

                  {messagesState.error ? (
                    <div className="rounded-[24px] border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30">
                      {messagesState.error}
                    </div>
                  ) : null}

                  {messagesState.isLoading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 5 }).map((_, index) => (
                        <div
                          key={`message-skeleton-${index}`}
                          className={`h-16 animate-pulse rounded-[24px] ${
                            index % 2 === 0
                              ? 'mr-auto w-[72%] bg-white dark:bg-zinc-900'
                              : 'ml-auto w-[60%] bg-zinc-200 dark:bg-zinc-800'
                          }`}
                        />
                      ))}
                    </div>
                  ) : null}

                  {!messagesState.isLoading && !messagesState.items.length && activePeer ? (
                    <div className="flex h-full items-center justify-center">
                      <div className="max-w-sm rounded-lg border border-border bg-card px-5 py-6 text-center text-sm text-muted">
                        {t('messages.emptyChat')}
                      </div>
                    </div>
                  ) : null}

                  {!messagesState.isLoading &&
                  Boolean(messageSearchValue.trim()) &&
                  !filteredMessages.length ? (
                    <div className="flex h-full items-center justify-center">
                      <div className="max-w-sm rounded-lg border border-border bg-card px-5 py-6 text-center text-sm text-muted">
                        {t('messages.noSearchResults')}
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-4">
                    {filteredMessages.map((message) => {
                      const isMine =
                        message.sender?.toString?.() === user.id || message.sender === user.id

                      return (
                        <MessageBubble
                          key={message._id || `${message.sender}-${message.createdAt}`}
                          message={message}
                          isMine={isMine}
                          isMenuOpen={openMessageMenuId === (message._id || message.id)}
                          isEditing={editingMessageId === (message._id || message.id)}
                          editingText={editingMessageText}
                          isHighlighted={highlightedMessageId === (message._id || message.id)}
                          activePeer={activePeer}
                          user={user}
                          onEditChange={setEditingMessageText}
                          onEditCancel={handleCancelEditMessage}
                          onEditSave={() => handleSaveEditedMessage(message)}
                          onOpenMenu={() =>
                            setOpenMessageMenuId((current) =>
                              current === (message._id || message.id)
                                ? ''
                                : message._id || message.id,
                            )
                          }
                          onCopy={() => handleCopyMessage(message)}
                          onReply={() => handleStartReply(message)}
                          onDelete={() => handleDeleteMessage(message)}
                          onStartEdit={() => handleStartEditMessage(message)}
                          onReport={setReportTarget}
                          onScrollToMessage={handleScrollToMessage}
                          onToggleReaction={handleToggleReaction}
                          isMobileViewport={isMobileViewport}
                          t={t}
                          onOpenMedia={(items, index) =>
                            setLightboxMedia({
                              items,
                              index,
                            })
                          }
                        />
                      )
                    })}

                    {isPeerTyping ? (
                      <div className="flex items-end gap-2 justify-start transition-all duration-300">
                        <UserAvatar
                          user={activePeer}
                          className="size-7 shrink-0 bg-primary text-inverse"
                          textClassName="text-[10px] font-semibold"
                        />
                        <div className="rounded-2xl rounded-bl-sm border border-border bg-card px-3.5 py-2 shadow-sm flex items-center gap-2">
                          <span className="text-xs font-medium text-text">
                            {t('messages.typing', { defaultValue: 'Yazıyor...' })}
                          </span>
                          <div className="flex items-center gap-1 py-0.5">
                            <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                            <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                            <span className="size-1.5 rounded-full bg-primary animate-bounce" />
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                <MessageComposer
                  activePeer={activePeer}
                  cancelVoiceRecording={cancelVoiceRecording}
                  composerRef={composerRef}
                  handleCancelReply={handleCancelReply}
                  handleDraftChange={handleDraftChange}
                  handleMessageKeyDown={handleMessageKeyDown}
                  handleSelectImages={handleSelectImages}
                  handleSelectVideo={handleSelectVideo}
                  handleSendMessage={handleSendMessage}
                  imageInputRef={imageInputRef}
                  isMobileViewport={isMobileViewport}
                  isOptimizingMedia={isOptimizingMedia}
                  isRecordingVoice={isRecordingVoice}
                  isSending={isSending}
                  messageDraft={messageDraft}
                  messageFiles={messageFiles}
                  messagePreviews={messagePreviews}
                  mobileComposerStyle={mobileComposerStyle}
                  recordingDuration={recordingDuration}
                  removePreview={removePreview}
                  replyingToMessage={replyingToMessage}
                  scrollMessagesToBottom={scrollMessagesToBottom}
                  sendError={sendError}
                  setShowAttachmentMenu={setShowAttachmentMenu}
                  showAttachmentMenu={showAttachmentMenu}
                  startVoiceRecording={startVoiceRecording}
                  stopVoiceRecording={stopVoiceRecording}
                  textareaRef={textareaRef}
                  uploadProgress={uploadProgress}
                  user={user}
                  videoInputRef={videoInputRef}
                />
              </div>
            ) : null}
          </div>
        </section>
      </SocialLayout>

      <ReportDialog
        open={Boolean(reportTarget)}
        targetKind={reportTarget?.kind}
        targetId={reportTarget?.id}
        title={t('messages.reportMessage')}
        onClose={() => setReportTarget(null)}
      />
      <MediaLightbox
        items={lightboxMedia?.items || []}
        activeIndex={lightboxMedia?.index || 0}
        onClose={() => setLightboxMedia(null)}
        onNavigate={handleNavigateLightbox}
        t={t}
      />

      <ActionToast toast={toast} onClose={() => setToast(null)} />
    </>
  )
}

export default MessagesPage
