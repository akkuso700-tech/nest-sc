import { useEffect, useRef } from 'react'
import { connectSocketClient, disconnectSocketClient } from '../../../services/socketClient.js'

// Socket event -> handler name.
export const MESSAGE_SOCKET_EVENTS = {
  new_message: 'onNewMessage',
  messages_read: 'onMessagesRead',
  message_updated: 'onMessageUpdated',
  message_deleted: 'onMessageDeleted',
  'message:reaction': 'onMessageReaction',
  'typing:start': 'onTypingStart',
  'typing:stop': 'onTypingStop',
  'users:online': 'onUsersOnline',
  'user:status': 'onUserStatus',
}

/**
 * Keeps the messages page subscribed to realtime events while `enabled`.
 * Handlers are read at event time, so they always see the latest state; the
 * subscription itself is not torn down when the open conversation changes.
 * `onDisconnect` runs when the subscription ends (unmount or sign-out).
 */
export function useMessagesSocket(enabled, handlers) {
  const handlersRef = useRef(handlers)

  useEffect(() => {
    handlersRef.current = handlers
  })

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    const socket = connectSocketClient()
    const listeners = Object.entries(MESSAGE_SOCKET_EVENTS).map(([event, handlerName]) => {
      const listener = (payload) => handlersRef.current?.[handlerName]?.(payload)
      socket.on(event, listener)
      return [event, listener]
    })

    return () => {
      listeners.forEach(([event, listener]) => socket.off(event, listener))
      handlersRef.current?.onDisconnect?.()
      disconnectSocketClient()
    }
  }, [enabled])
}
