// A setState-style setter (value or updater) for data kept whole in one query's cache.
export function cacheValueSetter(queryClient, queryKey, fallback) {
  return (next) =>
    queryClient.setQueryData(queryKey, (current) => {
      const value = current ?? fallback
      return typeof next === 'function' ? next(value) : next
    })
}
