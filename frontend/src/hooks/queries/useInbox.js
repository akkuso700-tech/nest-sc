import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys'
import {
  markConversationReadInPayload,
  markNotificationsReadInPayload,
  removeConversationFromPayload,
  updateConversationsInPayload,
  removeNotificationFromPayload,
  summarizeConversations,
  summarizeNotifications,
} from '../../lib/inboxSummary.js'
import { getConversations } from '../../services/messagesService'
import { getNotifications } from '../../services/notificationsService'
import { connectSocketClient, disconnectSocketClient } from '../../services/socketClient'

// Header badges, dropdown previews and the post overlay share these two requests, so a
// page change no longer refetches them; realtime events and window focus keep them fresh.
export const INBOX_SUMMARY_LIMIT = 100
const inboxNotificationsParams = { limit: INBOX_SUMMARY_LIMIT }

export function useNotificationSummaryQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.list(inboxNotificationsParams),
    queryFn: () => getNotifications(inboxNotificationsParams),
    select: summarizeNotifications,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    enabled,
  })
}

const conversationsQueryKey = queryKeys.messages.conversations(INBOX_SUMMARY_LIMIT)
const conversationsQueryOptions = {
  queryKey: conversationsQueryKey,
  queryFn: () => getConversations(INBOX_SUMMARY_LIMIT),
  staleTime: 30 * 1000,
  refetchOnWindowFocus: true,
}

export function useConversationSummaryQuery({ enabled = true } = {}) {
  return useQuery({ ...conversationsQueryOptions, select: summarizeConversations, enabled })
}

// The full conversation list (messages page); the same cache entry as the header badge.
export function useConversationsQuery({ enabled = true } = {}) {
  return useQuery({ ...conversationsQueryOptions, enabled })
}

export function updateConversationsInCache(queryClient, update) {
  queryClient.setQueryData(conversationsQueryKey, (payload) => updateConversationsInPayload(payload, update))
}

// Call after the server marked the conversation read. A list request already in flight may
// carry the old unread count, so it is dropped and the list fetched again.
export function markConversationReadInCache(queryClient, conversationId) {
  queryClient.setQueryData(conversationsQueryKey, (payload) => markConversationReadInPayload(payload, conversationId))
  invalidateConversations(queryClient)
}

export function removeConversationFromCache(queryClient, conversationId) {
  queryClient.setQueryData(conversationsQueryKey, (payload) => removeConversationFromPayload(payload, conversationId))
}

// Cache updates shared by every notification list (badges, previews, the notifications page).
export function markNotificationsReadInCache(queryClient, ids, readAt) {
  queryClient.setQueriesData({ queryKey: queryKeys.notifications.all }, (payload) =>
    markNotificationsReadInPayload(payload, ids, readAt),
  )
}

export function removeNotificationFromCache(queryClient, id) {
  queryClient.setQueriesData({ queryKey: queryKeys.notifications.all }, (payload) =>
    removeNotificationFromPayload(payload, id),
  )
}

export function invalidateNotifications(queryClient) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
}

export function invalidateConversations(queryClient) {
  return queryClient.invalidateQueries({ queryKey: conversationsQueryKey })
}

// One socket subscription for however many components need live inbox data.
let realtimeSubscribers = 0
let detachRealtime = null

function attachInboxRealtime(queryClient) {
  const socket = connectSocketClient()
  const refreshConversations = () => invalidateConversations(queryClient)
  const refreshNotifications = () => invalidateNotifications(queryClient)
  const refreshAll = () => {
    refreshConversations()
    refreshNotifications()
  }
  const listeners = [
    ['connect', refreshAll],
    ['new_message', refreshConversations],
    ['messages_read', refreshConversations],
    ['notification:new', refreshNotifications],
    ['notification:updated', refreshNotifications],
    ['notification:read', refreshNotifications],
    ['notification:read:all', refreshNotifications],
  ]
  listeners.forEach(([event, handler]) => socket.on(event, handler))
  return () => {
    listeners.forEach(([event, handler]) => socket.off(event, handler))
    disconnectSocketClient()
  }
}

export function useInboxRealtime(enabled) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!enabled) return undefined
    realtimeSubscribers += 1
    if (realtimeSubscribers === 1) detachRealtime = attachInboxRealtime(queryClient)
    return () => {
      realtimeSubscribers -= 1
      if (realtimeSubscribers === 0) {
        detachRealtime?.()
        detachRealtime = null
      }
    }
  }, [enabled, queryClient])
}
