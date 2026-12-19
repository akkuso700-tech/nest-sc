import { useTranslation } from 'react-i18next'
import { BackIcon, CheckIcon, InfoIcon, MoreIcon, PhoneIcon, SearchIcon, TrashIcon, VideoIcon } from '../../../pages/MessagesPageIcons.jsx'
import { Link } from 'react-router-dom'
import UserAvatar from '../../../components/common/UserAvatar.jsx'
import VerifiedBadge from '../../../components/common/VerifiedBadge.jsx'
import { formatClockTime, getFullName } from '../../../utils/social.js'

// Moved out of MessagesPage unchanged; every value it needs comes in as a prop.
export default function ChatHeader({
  activeConversation,
  activeConversationId,
  activePeer,
  activePresenceLabel,
  callState,
  handleBackToInbox,
  handleBlockConversation,
  handleHideConversation,
  handleMarkConversationRead,
  handleStartVideoCall,
  handleStartVoiceCall,
  isActivePeerOnline,
  isMobileViewport,
  isPeerTyping,
  lang,
  matchedMessagesCount,
  messageSearchValue,
  setMessageSearchValue,
  setShowChatMenu,
  setShowMessageSearch,
  showChatMenu,
  showMessageSearch,
}) {
  const { t } = useTranslation()

  return (
    <div className="sticky top-0 z-10 border-b border-border bg-card">
      {activePeer ? (
        isMobileViewport ? (
          <div className="relative h-12 px-1">
            <div className="flex h-full items-center gap-3">
              <button
                type="button"
                onClick={handleBackToInbox}
                className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text"
                aria-label={t('messages.backToInbox')}
              >
                <BackIcon />
              </button>

              <Link
                to={`/${lang}/u/${activePeer.username}`}
                className="flex min-w-0 flex-1 items-center gap-2.5"
              >
                <div className="relative shrink-0">
                  <UserAvatar
                    user={activePeer}
                    className="size-8 shrink-0 bg-primary text-inverse"
                    textClassName="text-xs font-semibold"
                  />
                  {isActivePeerOnline ? (
                    <span
                      className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                      title={t('messages.presence.online', { defaultValue: 'Çevrimiçi' })}
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text">
                    <span className="flex items-center gap-1">{getFullName(activePeer)} <VerifiedBadge user={activePeer} size="xs" /></span>
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    {isPeerTyping ? (
                      <span className="text-primary font-medium inline-flex items-center gap-1">
                        {t('messages.typing', { defaultValue: 'Yazıyor...' })}
                        <span className="inline-flex gap-0.5">
                          <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></span>
                          <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]"></span>
                          <span className="size-1 rounded-full bg-primary animate-bounce"></span>
                        </span>
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1 ${isActivePeerOnline ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                        {isActivePeerOnline ? <span className="size-1.5 rounded-full bg-emerald-500 inline-block" /> : null}
                        {activePresenceLabel}
                      </span>
                    )}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleStartVoiceCall}
                disabled={callState !== 'idle'}
                className="grid size-9 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
                title={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
              >
                <PhoneIcon className="size-4" />
              </button>

              <button
                type="button"
                onClick={handleStartVideoCall}
                disabled={callState !== 'idle'}
                className="grid size-9 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('calling.videoCall', { defaultValue: 'Görüntülü Arama' })}
                title={t('calling.videoCall', { defaultValue: 'Görüntülü Arama' })}
              >
                <VideoIcon className="size-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowChatMenu((current) => !current)}
                  className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text"
                  aria-label={t('messages.conversationActions')}
                >
                  <MoreIcon />
                </button>

                {showChatMenu ? (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-20 w-[190px] overflow-hidden rounded-lg border border-border bg-card py-2 shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
                    <button
                      type="button"
                      onClick={() => {
                        handleMarkConversationRead(activeConversationId)
                        setShowChatMenu(false)
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                    >
                      <CheckIcon />
                      <span>{t('messages.markRead')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleHideConversation(activeConversationId)
                        setShowChatMenu(false)
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                    >
                      <TrashIcon />
                      <span>{t('messages.deleteConversation')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleBlockConversation(activeConversationId)
                        setShowChatMenu(false)
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-rose-600 transition hover:bg-rose-50 dark:hover:bg-zinc-900"
                    >
                      <InfoIcon />
                      <span>{t('messages.block')}</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <Link
                to={`/${lang}/u/${activePeer.username}`}
                className="flex min-w-0 flex-1 items-center gap-3 "
              >
                <div className="relative shrink-0">
                  <UserAvatar
                    user={activePeer}
                    className="size-12 shrink-0 bg-primary text-inverse"
                    textClassName="text-sm font-semibold"
                  />
                  {isActivePeerOnline ? (
                    <span
                      className="absolute bottom-0.5 right-0.5 size-3.5 rounded-full bg-emerald-500 ring-2 ring-card shadow-sm"
                      title={t('messages.presence.online', { defaultValue: 'Çevrimiçi' })}
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text">
                    <span className="flex items-center gap-1">{getFullName(activePeer)} <VerifiedBadge user={activePeer} size="xs" /></span>
                  </p>
                  <p className="truncate text-xs text-muted">
                    {isPeerTyping ? (
                      <span className="text-primary font-medium inline-flex items-center gap-1">
                        {t('messages.typing', { defaultValue: 'Yazıyor...' })}
                        <span className="inline-flex gap-0.5">
                          <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></span>
                          <span className="size-1 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]"></span>
                          <span className="size-1 rounded-full bg-primary animate-bounce"></span>
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <span>@{activePeer.username}</span>
                        <span>•</span>
                        <span className={`inline-flex items-center gap-1 ${isActivePeerOnline ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
                          {isActivePeerOnline ? <span className="size-1.5 rounded-full bg-emerald-500 inline-block" /> : null}
                          {activePresenceLabel}
                        </span>
                      </span>
                    )}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleStartVoiceCall}
                disabled={callState !== 'idle'}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
                title={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
              >
                <PhoneIcon className="size-5" />
              </button>

              <button
                type="button"
                onClick={handleStartVideoCall}
                disabled={callState !== 'idle'}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('calling.videoCall', { defaultValue: 'Görüntülü Arama' })}
                title={t('calling.videoCall', { defaultValue: 'Görüntülü Arama' })}
              >
                <VideoIcon className="size-5" />
              </button>

              <button
                type="button"
                onClick={() => setShowMessageSearch((current) => !current)}
                className={`grid size-11 cursor-pointer place-items-center rounded-full transition ${
                  showMessageSearch
                    ? 'bg-primary text-inverse'
                    : 'text-muted hover:bg-secondary hover:text-text'
                }`}
                aria-label={t('messages.searchMessages')}
                title={t('messages.searchMessages')}
              >
                <SearchIcon />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowChatMenu((current) => !current)}
                  className={`grid size-11 place-items-center cursor-pointer rounded-full transition ${
                    showChatMenu
                    ? 'bg-primary text-inverse'
                    : 'text-muted hover:bg-secondary hover:text-text'
                  }`}
                  aria-label={t('messages.conversationDetails')}
                  title={t('messages.conversationDetails')}
                >
                  <InfoIcon />
                </button>

                {showChatMenu ? (
                  <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-[280px] rounded-[24px] border border-border bg-card p-3 shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
                    <div className="flex items-center gap-3 rounded-[20px] bg-secondary p-3">
                      <UserAvatar
                        user={activePeer}
                        className="size-12 shrink-0 bg-primary text-inverse"
                        textClassName="text-sm font-semibold"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text">
                          <span className="flex items-center gap-1">{getFullName(activePeer)} <VerifiedBadge user={activePeer} size="xs" /></span>
                        </p>
                        <p className="truncate text-xs text-muted">
                          @{activePeer.username}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2 text-sm text-muted">
                      <div className="rounded-[18px] border border-border px-3 py-2">
                        {t('messages.lastMessage')}{' '}
                        <span className="font-medium text-text">
                          {activeConversation?.lastMessageAt
                            ? formatClockTime(activeConversation.lastMessageAt)
                            : '--:--'}
                        </span>
                      </div>
                      <div className="rounded-[18px] border border-border px-3 py-2">
                        {t('messages.visibleMessages')}{' '}
                        <span className="font-medium text-text">
                          {matchedMessagesCount}
                        </span>
                      </div>
                      <Link
                        to={`/${lang}/u/${activePeer.username}`}
                        className="flex items-center justify-between rounded-[18px] px-3 py-2 transition hover:bg-secondary"
                        onClick={() => setShowChatMenu(false)}
                      >
                        <span>{t('messages.viewProfile')}</span>
                        <span className="text-zinc-400">→</span>
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {showMessageSearch ? (
              <div className="rounded-[22px] border border-border bg-secondary px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-soft">
                    <SearchIcon />
                  </span>
                  <input
                    autoFocus
                    type="text"
                    value={messageSearchValue}
                    onChange={(event) => setMessageSearchValue(event.target.value)}
                    placeholder={t('messages.searchThisConversation')}
                    className="w-full bg-transparent text-sm text-text outline-none placeholder:text-muted"
                  />
                  <span className="text-[11px] text-soft">
                    {matchedMessagesCount}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-muted">
          {t('messages.selectConversation')}
        </div>
      )}
    </div>
  )
}
