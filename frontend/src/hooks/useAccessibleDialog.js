import { useEffect, useRef } from 'react'
import {
  getFocusBefore,
  getFocusableElements,
  isTopDialog,
  lockBodyScroll,
  pushDialog,
  trackFocusHistory,
} from '../lib/dialogStack.js'

/**
 * Gives an existing overlay the behaviour of a modal dialog:
 * - moves focus into it when it opens and back to the opener when it closes,
 * - keeps Tab / Shift+Tab inside it,
 * - closes it on Escape (only the top-most dialog reacts),
 * - locks page scrolling with a shared counter (safe for nested dialogs).
 *
 * Attach the returned ref to the dialog panel (the element with role="dialog"),
 * or pass an existing ref as `containerRef` when the panel already has one.
 */
export function useAccessibleDialog({
  open = true,
  onClose,
  initialFocusRef,
  // Focus the panel itself instead of its first control (e.g. incoming call, so a
  // stray Enter from the user's typing cannot press "Decline").
  focusContainer = false,
  closeOnEscape = true,
  lockScroll = true,
  trapFocus = true,
  restoreFocus = true,
  containerRef: externalContainerRef,
} = {}) {
  const ownContainerRef = useRef(null)
  const containerRef = externalContainerRef || ownContainerRef
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (typeof document !== 'undefined') trackFocusHistory(document)
  }, [])

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined

    const entry = {}
    const removeFromStack = pushDialog(entry)
    const releaseScroll = lockScroll ? lockBodyScroll(document) : null
    let knownContainer = containerRef.current
    // If the dialog already took focus while mounting (autoFocus), the opener is the
    // element that was focused just before that.
    const activeOnOpen = document.activeElement
    const previouslyFocused = knownContainer?.contains(activeOnOpen)
      ? getFocusBefore(activeOnOpen)
      : activeOnOpen

    const focusInitial = () => {
      const container = containerRef.current
      knownContainer = container || knownContainer
      if (!container || container.contains(document.activeElement)) return
      const target = initialFocusRef?.current
        || (focusContainer ? container : getFocusableElements(container)[0])
        || container
      if (target === container && !container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }
    const frame = window.requestAnimationFrame(focusInitial)

    const handleKeyDown = (event) => {
      if (!isTopDialog(entry)) return
      const container = containerRef.current
      if (!container) return

      if (event.key === 'Escape') {
        if (!closeOnEscape || event.defaultPrevented) return
        event.preventDefault()
        onCloseRef.current?.()
        return
      }

      if (event.key !== 'Tab' || !trapFocus) return
      const focusable = getFocusableElements(container)
      if (focusable.length === 0) {
        event.preventDefault()
        if (!container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1')
        container.focus({ preventScroll: true })
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      const outside = !container.contains(active)
      if (event.shiftKey && (outside || active === first || active === container)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (outside || active === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', handleKeyDown)
      removeFromStack()
      releaseScroll?.()

      if (!restoreFocus || !(previouslyFocused instanceof HTMLElement) || !previouslyFocused.isConnected) return
      const active = document.activeElement
      const focusWasInDialog = !active || active === document.body || !active.isConnected
        || Boolean(knownContainer?.contains(active))
      if (focusWasInDialog) previouslyFocused.focus({ preventScroll: true })
    }
  }, [open, closeOnEscape, lockScroll, trapFocus, restoreFocus, initialFocusRef, containerRef, focusContainer])

  return containerRef
}
