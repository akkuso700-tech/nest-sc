// Shared bookkeeping for modal dialogs: which dialog is on top (only that one
// reacts to Escape / Tab) and a counted body scroll lock, so closing a nested
// dialog does not unlock scrolling while another dialog is still open.

const openDialogs = []
let scrollLockCount = 0
let savedBodyOverflow = ''

export function pushDialog(entry) {
  openDialogs.push(entry)
  return () => {
    const index = openDialogs.lastIndexOf(entry)
    if (index >= 0) openDialogs.splice(index, 1)
  }
}

export function isTopDialog(entry) {
  return openDialogs.length > 0 && openDialogs[openDialogs.length - 1] === entry
}

export function getOpenDialogCount() {
  return openDialogs.length
}

export function lockBodyScroll(doc = globalThis.document) {
  const body = doc?.body
  if (!body) return () => {}

  if (scrollLockCount === 0) {
    savedBodyOverflow = body.style.overflow
    body.style.overflow = 'hidden'
  }
  scrollLockCount += 1

  let released = false
  return () => {
    if (released) return
    released = true
    scrollLockCount = Math.max(0, scrollLockCount - 1)
    if (scrollLockCount === 0) body.style.overflow = savedBodyOverflow
  }
}

// Remembers the element focused before the current one, so a dialog whose content
// grabs focus while mounting (autoFocus) can still return focus to its opener.
let focusTrackingDocument = null
let currentFocus = null
let previousFocus = null

export function trackFocusHistory(doc = globalThis.document) {
  if (!doc || focusTrackingDocument === doc) return
  focusTrackingDocument = doc
  currentFocus = doc.activeElement
  doc.addEventListener('focusin', (event) => {
    if (event.target === currentFocus) return
    previousFocus = currentFocus
    currentFocus = event.target
  }, true)
}

export function getFocusBefore(element) {
  return element && element === currentFocus ? previousFocus : null
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function getFocusableElements(container) {
  if (!container?.querySelectorAll) return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((element) => {
    if (element.closest('[inert]')) return false
    if (typeof element.getClientRects === 'function' && element.getClientRects().length === 0) return false
    const view = element.ownerDocument?.defaultView
    return !view || view.getComputedStyle(element).visibility !== 'hidden'
  })
}

// Start early so the history already exists when the first dialog opens.
if (typeof document !== 'undefined') trackFocusHistory(document)
