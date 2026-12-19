import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CONSENT_OPEN_EVENT,
  readConsent,
  saveConsent,
} from '../../lib/cookieConsent.js'

const buttonBase =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition'

function ConsentToggle({ id, checked, onChange, label, description, disabled = false }) {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-3 rounded-xl border border-border bg-secondary/40 p-3 ${
        disabled ? 'opacity-70' : 'cursor-pointer'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-text">{label}</span>
        <span className="mt-0.5 block text-sm leading-5 text-muted">{description}</span>
      </span>
    </label>
  )
}

/**
 * Asks for cookie consent on the first visit and whenever the visitor opens the
 * preferences again (footer link). Until a choice is saved, index.html keeps
 * Analytics unloaded.
 */
function CookieConsentBanner() {
  const { t } = useTranslation()
  const headingId = useId()
  const idPrefix = useId()
  const [isOpen, setIsOpen] = useState(() => readConsent() === null)
  const [showDetails, setShowDetails] = useState(false)
  const [analytics, setAnalytics] = useState(() => readConsent()?.analytics ?? false)

  useEffect(() => {
    const handleOpen = () => {
      const saved = readConsent()
      setAnalytics(saved?.analytics ?? false)
      setShowDetails(true)
      setIsOpen(true)
    }
    window.addEventListener(CONSENT_OPEN_EVENT, handleOpen)
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, handleOpen)
  }, [])

  if (!isOpen) return null

  const finish = (choice) => {
    saveConsent(choice)
    setIsOpen(false)
    setShowDetails(false)
  }

  return (
    <section
      role="region"
      aria-labelledby={headingId}
      className="fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] z-[70] max-h-[calc(100dvh-80px)] overflow-y-auto rounded-2xl border border-border bg-card p-4 text-text shadow-2xl md:inset-x-auto md:bottom-5 md:left-5 md:w-[420px] md:p-5"
    >
      <h2 id={headingId} className="text-base font-bold">
        {t('cookieConsent.title')}
      </h2>
      <p className="mt-1.5 text-sm leading-6 text-muted">{t('cookieConsent.description')}</p>

      {showDetails ? (
        <div className="mt-3 space-y-2">
          <ConsentToggle
            id={`${idPrefix}-necessary`}
            checked
            disabled
            label={t('cookieConsent.necessaryTitle')}
            description={t('cookieConsent.necessaryDescription')}
          />
          <ConsentToggle
            id={`${idPrefix}-analytics`}
            checked={analytics}
            onChange={setAnalytics}
            label={t('cookieConsent.analyticsTitle')}
            description={t('cookieConsent.analyticsDescription')}
          />
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${buttonBase} border border-border-strong bg-card text-text hover:bg-secondary`}
          onClick={() => finish({ analytics: false })}
        >
          {t('cookieConsent.rejectAll')}
        </button>
        <button
          type="button"
          className={`${buttonBase} bg-primary text-inverse hover:bg-primary-hover`}
          onClick={() => finish({ analytics: true })}
        >
          {t('cookieConsent.acceptAll')}
        </button>
        {showDetails ? (
          <button
            type="button"
            className={`${buttonBase} col-span-2 border border-border-strong bg-secondary text-text hover:bg-secondary-hover`}
            onClick={() => finish({ analytics })}
          >
            {t('cookieConsent.saveChoices')}
          </button>
        ) : (
          <button
            type="button"
            className={`${buttonBase} col-span-2 text-primary hover:bg-primary/10`}
            onClick={() => setShowDetails(true)}
          >
            {t('cookieConsent.manage')}
          </button>
        )}
      </div>
    </section>
  )
}

export default CookieConsentBanner
