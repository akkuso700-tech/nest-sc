import { useEffect, useRef } from 'react'
import { connectSocketClient, disconnectSocketClient } from '../../../services/socketClient.js'
import {
  getAnonymousDirectChats,
  getAnonymousRooms,
  getDirectChatMessages,
  getRoomMessages,
} from '../../../services/anonymousService.js'
import { playMessageSound, playMentionSound } from '../../../utils/notificationSound.js'

/**
 * Lounge realtime: joins the lounge over the socket while signed in and keeps the page's
 * state in step with room, direct chat, typing, reveal, moderation and call events.
 *
 * Moved out of AnonymousLoungePage unchanged. As before, the subscription is set up when
 * the user signs in (or the language changes) and reads the page's setters and refs from
 * that moment; current values are read through the refs (selectedRoomRef and friends).
 * Call signalling is forwarded to the handlers from useAnonymousCall.
 */
export function useLoungeSocket({
  isAuthenticated,
  t,
  handleIncomingCall,
  handleCallAnswered,
  handleIceCandidate,
  handleCallEnded,
  ...pageContext
}) {
  const pageContextRef = useRef(pageContext)

  useEffect(() => {
    pageContextRef.current = pageContext
  })

  useEffect(() => {
    const {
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
    } = pageContextRef.current

    if (!isAuthenticated) return

    const socket = connectSocketClient()
    socketRef.current = socket

    // Join lounge
    socket.emit('anon:join_lounge', {}, (res) => {
      if (res?.success) {
        if (res.profile) setAnonProfile(res.profile)
        if (res.onlineUsers) setOnlineRadarUsers(res.onlineUsers)
      }
    })

    // Listeners
    socket.on('anon:user_joined', (newUser) => {
      setOnlineRadarUsers((prev) => {
        const exists = prev.some((u) => u.anonymousId === newUser.anonymousId)
        if (exists) return prev
        return [...prev, newUser]
      })
    })

    socket.on('anon:user_left', ({ anonymousId }) => {
      setOnlineRadarUsers((prev) => prev.filter((u) => u.anonymousId !== anonymousId))
    })

    socket.on('anon:user_status_changed', ({ anonymousId, isBusy }) => {
      setOnlineRadarUsers((prev) =>
        prev.map((u) => (u.anonymousId === anonymousId ? { ...u, isBusy } : u)),
      )
    })

    socket.on('anon:new_room_message', (msg) => {
      setRoomMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg]
      })
    })

    socket.on('anon:room_activity', ({ roomId, lastMessage }) => {
      setRooms((prev) => {
        const target = prev.find((r) => r.id === roomId || r._id === roomId)
        if (!target) return prev
        const updatedTarget = {
          ...target,
          lastMessageAt: lastMessage.createdAt,
          lastMessageText: lastMessage.text || (lastMessage.hasMedia ? '📷 Medya' : ''),
          lastMessageSender: lastMessage.senderAlias,
        }
        const others = prev.filter((r) => r.id !== roomId && r._id !== roomId)
        return [updatedTarget, ...others]
      })

      const isCurrentRoom =
        selectedRoomRef.current &&
        (selectedRoomRef.current.id === roomId || selectedRoomRef.current._id === roomId) &&
        !activeDirectSessionRef.current

      if (!isCurrentRoom) {
        setRoomUnreadMap((prev) => {
          const current = prev[roomId] || { count: 0, hasMention: false }
          return {
            ...prev,
            [roomId]: {
              ...current,
              count: current.count + 1,
              lastMessage,
            },
          }
        })

        const isMuted = mutedRoomIdsRef.current.includes(roomId)
        if (!isMuted) {
          playMessageSound()
        }
      }
    })

    socket.on('anon:room_mention', ({ roomId }) => {
      playMentionSound()
      setRoomUnreadMap((prev) => {
        const current = prev[roomId] || { count: 0, hasMention: false }
        return {
          ...prev,
          [roomId]: {
            ...current,
            count: current.count + 1,
            hasMention: true,
          },
        }
      })
    })

    socket.on('anon:room_count_changed', ({ roomId, activeCount }) => {
      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, activeCount } : r)),
      )
    })

    socket.on('anon:room_message_deleted', ({ messageId }) => {
      setRoomMessages((prev) => prev.filter((m) => m.id !== messageId))
    })

    socket.on('anon:room_deleted', ({ roomId }) => {
      setRooms((prev) => prev.filter((r) => r.id !== roomId))
      setSelectedRoom((prev) => (prev?.id === roomId ? null : prev))
    })

    socket.on('anon:current_room_deleted', () => {
      alert('Bulunduğunuz oda kurucusu tarafından kapatıldı.')
      getAnonymousRooms().then((latestRooms) => {
        setRooms(latestRooms || [])
        if (latestRooms && latestRooms.length > 0) {
          setSelectedRoom(latestRooms[0])
        } else {
          setSelectedRoom(null)
        }
      })
    })

    // Private Room Join Requests Listeners
    socket.on('anon:room_join_requested', ({ roomId, requester }) => {
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id === roomId) {
            const existing = Array.isArray(r.pendingRequests) ? r.pendingRequests : []
            if (existing.some((p) => p.anonymousId === requester.anonymousId)) return r
            return { ...r, pendingRequests: [...existing, requester] }
          }
          return r
        }),
      )
      setSelectedRoom((prev) => {
        if (prev?.id === roomId) {
          const existing = Array.isArray(prev.pendingRequests) ? prev.pendingRequests : []
          if (existing.some((p) => p.anonymousId === requester.anonymousId)) return prev
          return { ...prev, pendingRequests: [...existing, requester] }
        }
        return prev
      })
    })

    socket.on('anon:kicked_from_room', ({ roomId, message }) => {
      showAlert(message || 'Odadan çıkarıldınız.', 'Bilgilendirme', 'warning')
      setSelectedRoom((prev) => (prev?.id === roomId ? null : prev))
      setMembersModalOpen(false)
    })

    socket.on('anon:banned_from_room', ({ roomId, message }) => {
      showAlert(message || 'Bu odaya girişiniz engellendi.', 'Uyarı', 'error')
      setSelectedRoom((prev) => (prev?.id === roomId ? null : prev))
      setRooms((prev) => prev.filter((r) => r.id !== roomId))
      setMembersModalOpen(false)
    })

    socket.on('anon:room_request_approved', ({ roomId, roomName }) => {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId ? { ...r, isMember: true, isPending: false } : r,
        ),
      )
      setSelectedRoom((prev) => {
        if (prev?.id === roomId) {
          return { ...prev, isMember: true, isPending: false }
        }
        return prev
      })
      getRoomMessages(roomId)
        .then((msgs) => setRoomMessages(msgs || []))
        .catch(() => {})
      if (socketRef.current?.connected) {
        socketRef.current.emit('anon:join_room', { roomId })
      }
      showAlert(
        `"${roomName}" odasına katılım isteğiniz kurucu tarafından onaylandı! Artık sohbete katılabilirsiniz. 🎉`,
        'Katılım Onaylandı',
        'success',
      )
    })

    socket.on('anon:room_request_rejected', ({ roomId }) => {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId ? { ...r, isPending: false } : r,
        ),
      )
      setSelectedRoom((prev) => {
        if (prev?.id === roomId) {
          return { ...prev, isPending: false }
        }
        return prev
      })
      showAlert('Gizli odaya katılım isteğiniz onaylanmadı.', 'Katılım Durumu', 'info')
    })

    // 1-on-1 Direct Chat listeners
    socket.on('anon:incoming_direct_request', ({ from }) => {
      setIncomingDirectRequest(from)
    })

    socket.on('anon:direct_started', ({ sessionId, chatKey, partner }) => {
      const key = chatKey || sessionId
      setDirectChats((prev) => {
        const exists = prev.find((c) => (c.chatKey || c.sessionId) === key || c.partner?.anonymousId === partner.anonymousId)
        let updated
        if (exists) {
          updated = prev.map((c) =>
            (c.chatKey || c.sessionId) === key || c.partner?.anonymousId === partner.anonymousId
              ? { ...c, sessionId: key, chatKey: key, partner, lastMessageAt: new Date().toISOString() }
              : c
          )
        } else {
          updated = [
            {
              id: key,
              sessionId: key,
              chatKey: key,
              partner,
              lastMessage: t('lounge.chats.chatStarted', { defaultValue: 'Sohbet başladı' }),
              lastMessageAt: new Date().toISOString(),
            },
            ...prev,
          ]
        }
        return updated
      })

      setIsMatching(false)
      setIncomingDirectRequest(null)
      setSentRequestModal(null)

      // Karşı taraf sohbeti kabul ettiğinde pop-up açmadan doğrudan sohbete geç
      setActiveDirectSession({ sessionId: key, chatKey: key, partner, isOffline: false })
      setDirectMessages([])
      setMobileTab('chat')
      setSideTab('chats')
      setMyRequestedReveal(false)
      setPartnerRequestedReveal(false)
      setRevealedUsers(null)

      socket.emit('anon:join_direct', { chatKey: key, sessionId: key })
      getDirectChatMessages(key)
        .then((msgs) => {
          if (Array.isArray(msgs)) setDirectMessages(msgs)
        })
        .catch(() => {})
    })

    socket.on('anon:new_direct_message', (msg) => {
      setIsPeerTyping(false)
      if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
      if (msg.sessionId) {
        if (typingSessionTimeoutsRef.current[msg.sessionId]) {
          clearTimeout(typingSessionTimeoutsRef.current[msg.sessionId])
          delete typingSessionTimeoutsRef.current[msg.sessionId]
        }
        setTypingSessionsMap((prev) => {
          const next = { ...prev }
          delete next[msg.sessionId]
          return next
        })
      }
      setDirectMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev
        return [...prev, msg]
      })
      setDirectChats((prev) => {
        const updated = prev.map((c) => {
          if (
            c.sessionId === msg.sessionId ||
            c.chatKey === msg.sessionId ||
            c.partner?.anonymousId === msg.senderAnonymousId
          ) {
            return {
              ...c,
              lastMessage: {
                text: msg.text || (msg.media?.length ? (msg.media[0].type === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf') : ''),
                senderAnonymousId: msg.senderAnonymousId,
                senderAlias: msg.senderAlias,
                hasMedia: Boolean(msg.media?.length),
              },
              lastMessageAt: msg.createdAt || new Date().toISOString(),
            }
          }
          return c
        })
        return updated
      })
    })

    socket.on('anon:typing_start', ({ sessionId }) => {
      if (sessionId) {
        setTypingSessionsMap((prev) => ({ ...prev, [sessionId]: true }))
        if (typingSessionTimeoutsRef.current[sessionId]) {
          clearTimeout(typingSessionTimeoutsRef.current[sessionId])
        }
        typingSessionTimeoutsRef.current[sessionId] = setTimeout(() => {
          setTypingSessionsMap((prev) => {
            const next = { ...prev }
            delete next[sessionId]
            return next
          })
        }, 3500)
      }

      const current = activeDirectSessionRef.current
      if (current && (current.sessionId === sessionId || current.chatKey === sessionId)) {
        setIsPeerTyping(true)
        if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
        peerTypingTimeoutRef.current = setTimeout(() => {
          setIsPeerTyping(false)
        }, 3500)
      }
    })

    socket.on('anon:typing_stop', ({ sessionId }) => {
      if (sessionId) {
        if (typingSessionTimeoutsRef.current[sessionId]) {
          clearTimeout(typingSessionTimeoutsRef.current[sessionId])
          delete typingSessionTimeoutsRef.current[sessionId]
        }
        setTypingSessionsMap((prev) => {
          const next = { ...prev }
          delete next[sessionId]
          return next
        })
      }

      const current = activeDirectSessionRef.current
      if (current && (current.sessionId === sessionId || current.chatKey === sessionId)) {
        setIsPeerTyping(false)
        if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
      }
    })

    socket.on('anon:direct_message_notification', ({ sessionId, message }) => {
      setDirectChats((prev) => {
        const exists = prev.some((c) => (c.chatKey || c.sessionId) === sessionId)
        if (!exists) {
          getAnonymousDirectChats()
            .then((chats) => {
              if (Array.isArray(chats)) {
                setDirectChats(chats)
              }
            })
            .catch(() => {})
          return prev
        }
        const updated = prev.map((c) => {
          if (c.sessionId === sessionId || c.chatKey === sessionId) {
            return {
              ...c,
              lastMessage: {
                text: message.text || (message.media?.length ? (message.media[0].type === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf') : ''),
                senderAnonymousId: message.senderAnonymousId,
                senderAlias: message.senderAlias,
                hasMedia: Boolean(message.media?.length),
              },
              lastMessageAt: message.createdAt || new Date().toISOString(),
            }
          }
          return c
        })
        return updated
      })
    })

    socket.on('anon:messages_read', ({ sessionId, chatKey }) => {
      const targetKey = chatKey || sessionId
      setDirectMessages((prev) =>
        prev.map((m) =>
          m.sessionId === targetKey || m.conversationId === targetKey
            ? { ...m, status: 'read' }
            : m,
        ),
      )
      setDirectChats((prev) =>
        prev.map((c) =>
          (c.chatKey || c.sessionId) === targetKey
            ? { ...c, unreadCount: 0, hasUnread: false }
            : c,
        ),
      )
    })

    socket.on('anon:partner_reveal_requested', () => {
      setPartnerRequestedReveal(true)
    })

    socket.on('anon:identities_fully_revealed', (payload) => {
      setRevealedUsers(payload)
    })

    socket.on('anon:direct_blocked', () => {
      setActiveDirectSession(null)
      setDirectMessages([])
      setMobileTab('rooms')
      showAlert(
        t('lounge.messages.chatBlocked', { defaultValue: 'Bu sohbet engellendi.' }),
        'Engellendi',
        'info'
      )
    })

    socket.on('anon:direct_rejected', () => {
      setSentRequestModal(null)
      setConfirmDialog({
        title: t('lounge.chats.requestRejectedTitle', { defaultValue: 'Sohbet İsteği Yanıtı' }),
        description: t('lounge.chats.requestRejectedDesc', {
          defaultValue: 'Sohbet isteğiniz kullanıcı tarafından reddedildi veya zaman aşımına uğradı.',
        }),
        icon: '⏳',
        iconBg: 'linear-gradient(135deg, #64748b, #475569)',
        confirmText: t('common.ok', { defaultValue: 'Anladım' }),
        isDanger: false,
        onConfirm: () => setConfirmDialog(null),
      })
    })

    socket.on('anon:incoming_call', handleIncomingCall)
    socket.on('anon:call_answered', handleCallAnswered)
    socket.on('anon:call_ice_candidate', handleIceCandidate)
    socket.on('anon:call_ended', handleCallEnded)

    return () => {
      socket.emit('anon:leave_lounge')
      socket.off('anon:user_joined')
      socket.off('anon:user_left')
      socket.off('anon:user_status_changed')
      socket.off('anon:new_room_message')
      socket.off('anon:room_activity')
      socket.off('anon:room_mention')
      socket.off('anon:room_count_changed')
      socket.off('anon:room_message_deleted')
      socket.off('anon:room_deleted')
      socket.off('anon:current_room_deleted')
      socket.off('anon:incoming_direct_request')
      socket.off('anon:direct_started')
      socket.off('anon:new_direct_message')
      socket.off('anon:typing_start')
      socket.off('anon:typing_stop')
      socket.off('anon:partner_reveal_requested')
      socket.off('anon:identities_fully_revealed')
      socket.off('anon:direct_blocked')
      socket.off('anon:direct_message_notification')
      socket.off('anon:messages_read')
      socket.off('anon:direct_rejected')
      socket.off('anon:incoming_call')
      socket.off('anon:call_answered')
      socket.off('anon:call_ice_candidate')
      socket.off('anon:call_ended')
      socket.off('anon:room_join_requested')
      socket.off('anon:room_request_approved')
      socket.off('anon:room_request_rejected')
      socket.off('anon:kicked_from_room')
      socket.off('anon:banned_from_room')
      Object.values(typingSessionTimeoutsRef.current).forEach((t) => clearTimeout(t))
      typingSessionTimeoutsRef.current = {}
      disconnectSocketClient()
    }
  }, [isAuthenticated, t, handleIncomingCall, handleCallAnswered, handleIceCandidate, handleCallEnded])
}
