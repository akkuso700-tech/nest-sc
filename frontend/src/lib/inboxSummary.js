// Pure helpers for the notification and conversation data shared through React Query
// (header badges, dropdown previews, the notifications page).

export const INBOX_PREVIEW_SIZE = 4

// Direct-message notifications are shown as message badges, not in the notification list.
export function isMessageNotification(notification) {
  return notification?.type === 'message' || (notification?.entityKind || '') === 'message'
}

export function summarizeNotifications(payload, previewSize = INBOX_PREVIEW_SIZE) {
  const items = (payload?.notifications || []).filter((item) => !isMessageNotification(item))
  return {
    items,
    unreadCount: items.filter((item) => !item.readAt).length,
    preview: items.slice(0, previewSize),
  }
}

export function summarizeConversations(payload, previewSize = INBOX_PREVIEW_SIZE) {
  const conversations = payload?.conversations || []
  return {
    conversations,
    unreadCount: conversations.reduce(
      (sum, conversation) => sum + Number(conversation.unreadCount || 0),
      0,
    ),
    preview: conversations.slice(0, previewSize),
  }
}

// Marks notifications read in a cached `getNotifications` payload.
// `ids` is an array of notification ids, or 'all'. Returns the same object when nothing changes.
export function markNotificationsReadInPayload(payload, ids, readAt = new Date().toISOString()) {
  if (!payload?.notifications) return payload
  const matches = ids === 'all' ? () => true : (item) => ids.includes(item._id)
  let changed = false
  const notifications = payload.notifications.map((item) => {
    if (item.readAt || !matches(item)) return item
    changed = true
    return { ...item, readAt }
  })
  return changed ? { ...payload, notifications } : payload
}

export function removeNotificationFromPayload(payload, id) {
  if (!payload?.notifications) return payload
  const notifications = payload.notifications.filter((item) => item._id !== id)
  return notifications.length === payload.notifications.length ? payload : { ...payload, notifications }
}

// Applies `update(conversations)` to a cached `getConversations` payload.
export function updateConversationsInPayload(payload, update) {
  if (!payload) return payload
  const conversations = payload.conversations || []
  const next = update(conversations)
  return next === conversations ? payload : { ...payload, conversations: next }
}

export function markConversationReadInPayload(payload, conversationId) {
  return updateConversationsInPayload(payload, (conversations) =>
    conversations.some((item) => item.id === conversationId && item.unreadCount)
      ? conversations.map((item) => (item.id === conversationId ? { ...item, unreadCount: 0 } : item))
      : conversations,
  )
}

export function removeConversationFromPayload(payload, conversationId) {
  return updateConversationsInPayload(payload, (conversations) =>
    conversations.some((item) => item.id === conversationId)
      ? conversations.filter((item) => item.id !== conversationId)
      : conversations,
  )
}
