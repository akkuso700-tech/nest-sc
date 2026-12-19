// Keeps only the newest of overlapping async requests.
//
//   const tracker = createRequestTracker()
//   const isCurrent = tracker.begin()   // when a request starts
//   const data = await load()
//   if (isCurrent()) setState(data)     // drop answers a newer request (or invalidate) replaced
//
// invalidate() drops every request in flight, e.g. on unmount or when the signed-in user changes.
export function createRequestTracker() {
  let latest = 0
  return {
    begin() {
      latest += 1
      const id = latest
      return () => id === latest
    },
    invalidate() {
      latest += 1
    },
  }
}
