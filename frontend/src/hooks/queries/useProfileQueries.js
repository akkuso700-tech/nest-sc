import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys'
import { getDiscoverySuggestions, getMyProfile, getProfileByUsername } from '../../services/usersService'

// A profile as seen by one viewer (follow state, private fields), cached per profile and viewer.
// Updates made on one profile can only land in that profile's entry, never in another page.
export function profileViewKey(username, viewerId) {
  const name = username ? String(username).toLowerCase() : '@me'
  return [...queryKeys.users.profile(name), { viewer: viewerId || '' }]
}

export function useProfileQuery({ username, viewerId, enabled = true }) {
  return useQuery({
    queryKey: profileViewKey(username, viewerId),
    queryFn: () => (username ? getProfileByUsername(username) : getMyProfile()),
    // Shown from cache at once when revisited, then refreshed in the background
    // (follower counts, edits made on another page).
    staleTime: 0,
    enabled,
  })
}

export function profileSuggestionsKey(viewerId) {
  return queryKeys.users.discovery({ mode: 'for-you', limit: 4, viewer: viewerId || '' })
}

export function useProfileSuggestionsQuery(viewerId) {
  return useQuery({
    queryKey: profileSuggestionsKey(viewerId),
    queryFn: () => getDiscoverySuggestions({ mode: 'for-you', limit: 4 }),
    staleTime: 5 * 60 * 1000,
  })
}

// Applies `update(profile)` to a cached profile; nothing happens when it is not cached.
export function updateCachedProfile(queryClient, key, update) {
  queryClient.setQueryData(key, (current) => (current === undefined ? current : update(current)))
}
