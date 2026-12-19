import { useTranslation } from 'react-i18next'
import { resolveMediaUrl } from '../../utils/media.js'
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog.js'

function ProfileImageLightbox({ open, imageUrl, title, onClose }) {
  const { t } = useTranslation()
  const resolvedImageUrl = resolveMediaUrl(imageUrl)
  const dialogRef = useAccessibleDialog({ open: Boolean(open && resolvedImageUrl), onClose })

  if (!open || !resolvedImageUrl) {
    return null
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        aria-label={t('common.close')}
      >
        X
      </button>

      <div className="max-h-full max-w-6xl" onClick={(event) => event.stopPropagation()}>
        <img
          src={resolvedImageUrl}
          alt={title}
          decoding="async"
          fetchPriority="high"
          className="max-h-[88vh] max-w-full rounded-[28px] object-contain shadow-2xl"
        />
      </div>
    </div>
  )
}

export default ProfileImageLightbox
