import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys.ts'
import { getPostDetail } from '../../services/postsService.js'

// One cached detail payload ({ post, comments, viewer }) per post, shared by the post page
// and a card's quick comments. Cached data shows at once and is refreshed in the background,
// so a like made elsewhere is never left stale.
export const postDetailKey = (postId) => queryKeys.posts.detail(String(postId || ''))

export function usePostDetailLiveQuery(postId) {
  return useQuery({
    queryKey: postDetailKey(postId),
    queryFn: () => getPostDetail(postId),
    enabled: Boolean(postId),
    staleTime: 0,
  })
}

export function fetchPostDetail(queryClient, postId) {
  return queryClient.fetchQuery({ queryKey: postDetailKey(postId), queryFn: () => getPostDetail(postId), staleTime: 0 })
}

// A setState-style updater for one post's cached detail. Bound to the post it was made for,
// so a reply that lands after the reader moved on still goes to the right post.
export function postDetailSetter(queryClient, postId) {
  return (update) =>
    queryClient.setQueryData(postDetailKey(postId), (current) => {
      if (!current) return current
      const next = update({ post: current.post, comments: current.comments || [], viewer: current.viewer })
      return { ...current, post: next.post, comments: next.comments, viewer: next.viewer }
    })
}
