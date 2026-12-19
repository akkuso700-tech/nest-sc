// Cached server data belongs to the signed-in user. Drop all of it whenever that user
// changes (sign-out, session expiry, signing in as someone else), so nothing from the
// previous account is shown or reused.
function userIdOf(state) {
  return state?.user?.id || state?.user?._id || null
}

export function bindQueryCacheToAuth(store, queryClient) {
  let currentUserId = userIdOf(store.getState())
  return store.subscribe((state) => {
    const nextUserId = userIdOf(state)
    if (nextUserId === currentUserId) return
    currentUserId = nextUserId
    queryClient.clear()
  })
}
