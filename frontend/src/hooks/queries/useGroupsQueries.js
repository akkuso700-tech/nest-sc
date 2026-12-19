import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys'
import { mapGroupsSidebar } from '../../lib/groupCards.js'
import {
  getGroupBySlug,
  getGroupMembers,
  getGroupPosts,
  getGroupsSidebar,
  getJoinRequests,
  getPendingGroupPosts,
} from '../../services/groupsService'

// Every group request is cached under its own group (and search), so moving between groups
// or typing in a search can no longer show one group's data on another group's page.
export const groupQueryKeys = {
  sidebar: () => queryKeys.groups.sidebar({ limit: 30 }),
  detail: (slug) => queryKeys.groups.detail(slug),
  posts: (groupId) => ['groups', 'posts', groupId, { limit: 20 }],
  members: (groupId, q) => queryKeys.groups.members(groupId, { q, limit: 100 }),
  pendingPosts: (groupId) => ['groups', 'pendingPosts', groupId],
  joinRequests: (groupId) => ['groups', 'joinRequests', groupId],
  feed: () => queryKeys.groups.feed(),
}

export function useGroupsSidebarQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: groupQueryKeys.sidebar(),
    queryFn: async () => mapGroupsSidebar(await getGroupsSidebar({ limit: 30 })),
    staleTime: 30 * 1000,
    enabled,
  })
}

export function useGroupQuery(slug, { enabled = true } = {}) {
  return useQuery({
    queryKey: groupQueryKeys.detail(slug),
    queryFn: () => getGroupBySlug(slug),
    staleTime: 0,
    enabled: enabled && Boolean(slug),
  })
}

export function useGroupPostsQuery(groupId) {
  return useQuery({
    queryKey: groupQueryKeys.posts(groupId),
    queryFn: () => getGroupPosts(groupId, { limit: 20 }),
    staleTime: 0,
    enabled: Boolean(groupId),
  })
}

export function useGroupMembersQuery(groupId, q) {
  return useQuery({
    queryKey: groupQueryKeys.members(groupId, q),
    queryFn: () => getGroupMembers(groupId, { q, limit: 100 }),
    staleTime: 0,
    // Keep this group's current list on screen while the next search loads
    // (never another group's list).
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey?.[2] === groupId ? previous : undefined,
    enabled: Boolean(groupId),
  })
}

export function useGroupModerationQueries(groupId) {
  const pendingPosts = useQuery({
    queryKey: groupQueryKeys.pendingPosts(groupId),
    queryFn: () => getPendingGroupPosts(groupId),
    staleTime: 0,
    enabled: Boolean(groupId),
  })
  const joinRequests = useQuery({
    queryKey: groupQueryKeys.joinRequests(groupId),
    queryFn: () => getJoinRequests(groupId),
    staleTime: 0,
    enabled: Boolean(groupId),
  })
  return { pendingPosts, joinRequests }
}
