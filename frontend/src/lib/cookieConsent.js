/**
 * Cookie consent state shared by the consent banner and the bootstrap script in
 * index.html.
 *
 * index.html starts every visitor with Google Consent Mode v2 set to "denied"
 * and only loads Google Analytics after analytics consent. The site shows no
 * ads, so there is no advertising category (a stored `ads` value is ignored). It exposes window.__nestApplyConsent, which this module
 * calls whenever the visitor saves a choice.
 *
 * CONSENT_STORAGE_KEY and CONSENT_VERSION are duplicated in index.html (it runs
 * before any module loads); scripts/cookie-consent.test.mjs keeps them in sync.
 * Bump CONSENT_VERSION when the categories change so visitors are asked again.
 */

export const CONSENT_STORAGE_KEY = 'nest_cookie_consent'
export const CONSENT_VERSION = 1
export const CONSENT_CHANGED_EVENT = 'nest:consent-changed'
export const CONSENT_OPEN_EVENT = 'nest:consent-open'

function getStorage() {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage || null
  } catch {
    return null
  }
}

/** Returns the saved choice, or null when the visitor has not chosen yet. */
export function readConsent() {
  const storage = getStorage()
  if (!storage) return null
  try {
    const parsed = JSON.parse(storage.getItem(CONSENT_STORAGE_KEY) || 'null')
    if (!parsed || parsed.version !== CONSENT_VERSION) return null
    return {
      version: CONSENT_VERSION,
      analytics: parsed.analytics === true,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    }
  } catch {
    return null
  }
}

/** Saves the visitor's choice and applies it to Google tags right away. */
export function saveConsent({ analytics }) {
  const consent = {
    version: CONSENT_VERSION,
    analytics: analytics === true,
    updatedAt: new Date().toISOString(),
  }

  const storage = getStorage()
  try {
    storage?.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent))
  } catch {
    // Storage blocked: the choice still applies for this page view.
  }

  if (typeof window !== 'undefined') {
    try {
      window.__nestApplyConsent?.(consent)
    } catch {
      // A failing tag must not break the banner.
    }
    window.dispatchEvent?.(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: consent }))
  }

  return consent
}

/** Re-opens the consent banner (used by the "Cookie preferences" footer link). */
export function openConsentPreferences() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT))
}
