// Nearest ancestor that scrolls (and so clips) vertically, or null for the viewport.
export function findScrollParent(element) {
  let node = element?.parentElement
  while (node && node !== document.body) {
    const { overflowY } = window.getComputedStyle(node)
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') {
      return node
    }
    node = node.parentElement
  }
  return null
}

// True when `anchor` has at least `needed` px of visible space above it.
export function hasRoomAbove(anchor, needed) {
  const scroller = findScrollParent(anchor)
  const visibleTop = scroller ? scroller.getBoundingClientRect().top : 0
  return anchor.getBoundingClientRect().top - visibleTop >= needed
}
