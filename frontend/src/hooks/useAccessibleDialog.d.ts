import type { RefObject } from 'react'

export interface AccessibleDialogOptions {
  open?: boolean
  onClose?: () => void
  initialFocusRef?: RefObject<HTMLElement | null>
  focusContainer?: boolean
  closeOnEscape?: boolean
  lockScroll?: boolean
  trapFocus?: boolean
  restoreFocus?: boolean
  containerRef?: RefObject<HTMLElement | null>
}

export function useAccessibleDialog<T extends HTMLElement = HTMLDivElement>(
  options?: AccessibleDialogOptions,
): RefObject<T | null>
