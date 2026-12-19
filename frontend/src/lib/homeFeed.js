// Pages of the home feed as kept by useInfiniteQuery, and how the page reads them.

const postIdOf = (post) => String(post?._id || post?.id || '')

// What to ask for after `lastPage`: the cursor when the server gives one, else the offset.
export function nextHomeFeedPage(lastPage) {
  const pagination = lastPage?.pagination
  if (!pagination?.hasMore) return undefined
  if (pagination.nextCursor) return { cursor: pagination.nextCursor }
  if (typeof pagination.nextOffset === 'number') return { offset: pagination.nextOffset }
  return undefined
}

// All loaded posts in order; a post that shifted onto the next page is shown once.
export function flattenHomeFeedPages(pages) {
  const seen = new Set()
  const posts = []
  for (const page of pages || []) {
    for (const post of page?.posts || []) {
      const id = postIdOf(post)
      if (id && seen.has(id)) continue
      if (id) seen.add(id)
      posts.push(post)
    }
  }
  return posts
}

// Applies `update(posts, pageIndex)` to every loaded page of cached feed data.
export function updateHomeFeedPages(data, update) {
  if (!data?.pages?.length) return data
  return { ...data, pages: data.pages.map((page, index) => ({ ...page, posts: update(page?.posts || [], index) })) }
}

export function removePostFromPages(data, postId) {
  const target = String(postId || '').trim()
  if (!target) return data
  return updateHomeFeedPages(data, (posts) => posts.filter((post) => postIdOf(post) !== target))
}
