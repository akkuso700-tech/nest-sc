// Pure updates of the open conversation's message list ({ items, ... }) for realtime events.
// Each returns the same state object when nothing changes, so React can skip a render.

const sameId = (a, b) => a != null && b != null && a.toString() === b.toString()
const itemMatches = (item, messageId) => sameId(item._id, messageId) || sameId(item.id, messageId)

// Adds a message the user just sent. The server's realtime echo of the same message can
// arrive before the send request returns, so an existing copy wins.
export function appendSentMessage(state, item) {
  if (state.items.some((existing) => itemMatches(existing, item._id))) {
    return state
  }
  return { ...state, items: [...state.items, item] }
}

export function appendIncomingMessage(state, message) {
  if (state.items.some((item) => itemMatches(item, message.id))) {
    return state
  }
  return {
    ...state,
    items: [
      ...state.items,
      {
        _id: message.id,
        conversation: message.conversationId,
        sender: message.sender,
        recipient: message.recipient,
        text: message.text,
        media: message.media || [],
        replyTo: message.replyTo || null,
        createdAt: message.createdAt,
        readAt: message.readAt,
      },
    ],
  }
}

// The reader's own messages keep their readAt; the other side's messages in that conversation get it.
export function markMessagesRead(state, { conversationId, userId, readAt }) {
  return {
    ...state,
    items: state.items.map((item) =>
      sameId(item.conversation, conversationId) && !sameId(item.sender, userId) ? { ...item, readAt } : item,
    ),
  }
}

export function updateMessageText(state, { messageId, text }) {
  return {
    ...state,
    items: state.items.map((item) => (itemMatches(item, messageId) ? { ...item, text } : item)),
  }
}

export function removeMessage(state, { messageId }) {
  return { ...state, items: state.items.filter((item) => !itemMatches(item, messageId)) }
}

export function setMessageReactions(state, { messageId, reactions }) {
  return {
    ...state,
    items: state.items.map((item) => (itemMatches(item, messageId) ? { ...item, reactions: reactions || [] } : item)),
  }
}
