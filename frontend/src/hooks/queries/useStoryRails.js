import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../lib/queryKeys.ts'
import { getStoryRails } from '../../services/storiesService.js'

// The story rails shown on the home and Loop pages: one cached list for both.
export const STORY_RAILS_KEY = queryKeys.stories.rails({ limit: 30 })

export function useStoryRailsQuery() {
  return useQuery({
    queryKey: STORY_RAILS_KEY,
    queryFn: () => getStoryRails({ limit: 30 }),
    staleTime: 60 * 1000,
  })
}

// setState-style updates of `{ rails }` written to the cached list.
export function storyRailsUpdater(queryClient) {
  return (update) =>
    queryClient.setQueryData(STORY_RAILS_KEY, (current) => ({
      ...(current || {}),
      rails: update({ rails: current?.rails || [] }).rails,
    }))
}
