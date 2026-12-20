import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import DialogPanel from '../ui/DialogPanel.jsx'

const SUPPORTED_LANGS = new Set(['tr', 'en', 'de', 'es'])
const PROMPT_REASONS = new Set(['like', 'save', 'default'])

const LoginPromptContext = createContext({ requestLogin: () => {} })

function resolveLang(pathname = '') {
  const firstSegment = pathname.split('/').filter(Boolean)[0] || ''
  return SUPPORTED_LANGS.has(firstSegment) ? firstSegment : 'tr'
}

function LoginPromptSheet({ reason, onClose }) {
  const { t } = useTranslation()
  const location = useLocation()
  const lang = resolveLang(location.pathname)
  const returnState = { from: `${location.pathname}${location.search}` }

  return (
    <div
      className="fixed inset-0 z-[160] flex items-end justify-center bg-zinc-950/55 backdrop-blur-sm sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={onClose}
    >
      <DialogPanel
        as="section"
        onClose={onClose}
        aria-labelledby="login-prompt-title"
        aria-describedby="login-prompt-body"
        className="relative w-full max-w-sm rounded-t-[28px] border border-border bg-card px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 text-center shadow-[0_30px_100px_rgba(0,0,0,0.35)] sm:rounded-[28px] sm:pb-6"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('loginPrompt.close')}
          className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>

        <div className="mx-auto grid size-14 place-items-center rounded-full bg-rose-500/12 text-rose-500" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-7">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>

        <h2 id="login-prompt-title" className="mt-4 text-lg font-semibold text-text">
          {t(`loginPrompt.title.${reason}`)}
        </h2>
        <p id="login-prompt-body" className="mt-2 text-sm leading-6 text-muted">
          {t('loginPrompt.body')}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <Link
            to={`/${lang}/login`}
            state={returnState}
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold !text-inverse transition hover:bg-primary-hover"
          >
            {t('loginPrompt.login')}
          </Link>
          <Link
            to={`/${lang}/signup`}
            state={returnState}
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-secondary px-5 text-sm font-semibold text-text transition hover:bg-secondary-hover"
          >
            {t('loginPrompt.signup')}
          </Link>
        </div>
      </DialogPanel>
    </div>
  )
}

export function LoginPromptProvider({ children }) {
  const [reason, setReason] = useState('')

  const requestLogin = useCallback((nextReason = 'default') => {
    setReason(PROMPT_REASONS.has(nextReason) ? nextReason : 'default')
  }, [])
  const closePrompt = useCallback(() => setReason(''), [])
  const value = useMemo(() => ({ requestLogin }), [requestLogin])

  return (
    <LoginPromptContext.Provider value={value}>
      {children}
      {reason ? <LoginPromptSheet reason={reason} onClose={closePrompt} /> : null}
    </LoginPromptContext.Provider>
  )
}

export function useLoginPrompt() {
  return useContext(LoginPromptContext)
}
