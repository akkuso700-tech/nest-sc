// Sidebar / list cards for groups, shared by the group pages.
export function mapGroupCard(group) {
  return {
    id: group.id,
    slug: group.slug,
    name: group.name,
    privacy: group.privacy || 'public',
    isViewerMember: Boolean(group.isViewerMember),
    members: `${group?.stats?.memberCount || 0} uye`,
    avatar: `${group.name || 'G'}`.slice(0, 2).toUpperCase(),
    coverImageUrl: group.coverImageUrl || '',
  }
}

export function mapGroupsSidebar(payload) {
  return {
    managed: (payload?.managed || []).map(mapGroupCard),
    joined: (payload?.joined || []).map(mapGroupCard),
    suggested: (payload?.suggested || []).filter((group) => group?.id && group?.slug).map(mapGroupCard),
  }
}

// A setter like useState's (value or updater) that writes one field of a cached payload.
// It writes to the entry it was made for, so a late answer cannot land on another page.
export function cacheFieldSetter(queryClient, queryKey, field, fallback) {
  return (next) =>
    queryClient.setQueryData(queryKey, (payload) => {
      const current = payload?.[field] ?? fallback
      const value = typeof next === 'function' ? next(current) : next
      return { ...(payload || {}), [field]: value }
    })
}

export const GROUP_FEED_PAGE_SIZE = 10
const GROUP_FEED_MAX_GROUPS = 100

// One request for the feed of all `groups`, newest first, `GROUP_FEED_PAGE_SIZE` posts a page.
export function buildGroupFeedRequest(groups, page, pageSize = GROUP_FEED_PAGE_SIZE) {
  const groupIds = [...new Set((groups || []).map((group) => group?.id).filter(Boolean))].slice(
    0,
    GROUP_FEED_MAX_GROUPS,
  )
  if (!groupIds.length) return null
  return { groupIds, limit: pageSize, offset: (Math.max(1, page) - 1) * pageSize }
}

const postIdOf = (post) => String(post?._id || post?.id || '')

// Adds the next page; a post that moved between pages (new posts arrived) is not shown twice.
export function appendUniquePosts(current, next) {
  const seen = new Set(current.map(postIdOf))
  return [...current, ...next.filter((post) => !seen.has(postIdOf(post)))]
}
