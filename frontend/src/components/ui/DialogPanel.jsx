import { useAccessibleDialog } from '../../hooks/useAccessibleDialog.js'

/**
 * The panel of a modal dialog rendered inline by a page (`{open ? <Overlay>...` style).
 * Mount it only while the dialog is open; it handles focus, Escape and scroll lock.
 */
export default function DialogPanel({
  as: Tag = 'div',
  onClose,
  dialogOptions,
  role = 'dialog',
  children,
  ...props
}) {
  const dialogRef = useAccessibleDialog({ onClose, ...dialogOptions })
  return (
    <Tag ref={dialogRef} role={role} aria-modal="true" {...props}>
      {children}
    </Tag>
  )
}
