import { useTranslation } from 'react-i18next'
import { BackIcon, CheckIcon, InfoIcon, MoreIcon, SearchIcon, TrashIcon } from '../../../pages/MessagesPageIcons.jsx'
import DialogPanel from '../../../components/ui/DialogPanel.jsx'
import UserAvatar from '../../../components/common/UserAvatar.jsx'
import VerifiedBadge from '../../../components/common/VerifiedBadge.jsx'
import { formatClockTime, getFullName } from '../../../utils/social.js'
import { getConversationPeer } from '../utils/messagesHelpers.jsx'

// Moved out of MessagesPage unchanged; every value it needs comes in as a prop.
export default function ConversationSidebar({
  activeConversationId,
  conversationsState,
  filteredConversations,
  handleBlockConversation,
  handleHideConversation,
  handleMarkConversationRead,
  isMobileViewport,
  navigate,
  onlineUserIds,
  openConversation,
  openConversationMenuId,
  searchValue,
  setOpenConversationMenuId,
  setSearchValue,
  setShowConversationSearchOverlay,
  shouldShowMobileChat,
  showConversationSearchOverlay,
  totalUnreadCount,
  typingUsersMap,
}) {
  const { t } = useTranslation()

  return (
    <aside className="flex h-full min-h-0 flex-col border-r border-border">
      {isMobileViewport ? (
        <div className="sticky top-0 z-10 border-b border-border bg-card">
          <div className="flex h-12 items-center gap-3 px-1">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text"
              aria-label={t('messages.back')}
            >
              <BackIcon />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold text-text">
                  {t('messages.title')}
                </p>
                {totalUnreadCount ? (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {totalUnreadCount}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-[11px] text-muted">
                {totalUnreadCount
                  ? t('messages.unreadCount', { count: totalUnreadCount })
                  : t('messages.allConversationsHere')}
              </p>
            </div>

            <div className="relative" data-conversation-search-shell="true">
              <button
                type="button"
                onClick={() => setShowConversationSearchOverlay(true)}
                className="grid size-9 place-items-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                aria-label={t('messages.searchConversations')}
              >
                <SearchIcon />
              </button>

              {showConversationSearchOverlay ? (
                <DialogPanel onClose={() => setShowConversationSearchOverlay(false)} aria-label={t('messages.searchConversations')} className="fixed inset-0 z-[60] bg-white dark:bg-zinc-950">
                  <div className="flex h-12 items-center gap-3 border-b border-zinc-200 px-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setShowConversationSearchOverlay(false)}
                      className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text"
                      aria-label={t('messages.closeSearch')}
                    >
                      <BackIcon />
                    </button>
                    <div className="flex h-9 flex-1 items-center gap-3 rounded-lg border border-border bg-secondary px-4">
                      <SearchIcon />
                      <input
                        autoFocus
                        type="text"
                        value={searchValue}
                        onChange={(event) => setSearchValue(event.target.value)}
                        placeholder={t('messages.searchConversations')}
                        className="w-full bg-transparent text-sm text-text outline-none placeholder:text-muted"
                      />
                    </div>
                  </div>
                </DialogPanel>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b border-border px-4 py-4">
          <div className="rounded-lg border border-border bg-secondary px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-soft">
                <SearchIcon />
              </span>
              <input
                type="text"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder={t('messages.searchConversations')}
                className="w-full bg-transparent text-sm text-text outline-none placeholder:text-muted"
              />
            </div>
          </div>
        </div>
      )}

      {conversationsState.error ? (
        <div className="px-4 py-3 text-sm text-rose-600">{conversationsState.error}</div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-0 py-1">
        {conversationsState.isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 7 }).map((_, index) => (
              <div
                key={`conversation-skeleton-${index}`}
                className="h-[78px] animate-pulse rounded-[24px] bg-secondary"
              />
            ))}
          </div>
        ) : null}

        {!conversationsState.isLoading && !filteredConversations.length ? (
          <div className="rounded-[24px] border border-dashed border-border px-4 py-5 text-sm text-muted">
            {t('messages.emptyConversations')}
          </div>
        ) : null}

        <div className="space-y-0.5">
          {filteredConversations.map((conversation) => {
            const peer = getConversationPeer(conversation)
            const peerId = peer?._id?.toString() || peer?.id?.toString() || ''
            const isPeerOnline = Boolean(peerId && onlineUserIds.has(peerId))
            const isActive = conversation.id === activeConversationId && shouldShowMobileChat

            return (
              <div
                key={conversation.id}
                className={`flex items-center gap-2 border-b border-border px-2 py-2 transition ${
                  isActive
                    ? 'bg-secondary cursor-pointer text-text '
                    : 'hover:bg-secondary'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openConversation(conversation.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-1 py-1 text-left"
                >
                  <div className="relative shrink-0">
                    <UserAvatar
                      user={peer}
                      className={`size-13 ${
                        isActive
                          ? 'bg-[rgb(var(--rgb-card)/0.15)] text-inverse'
                          : 'bg-primary text-inverse'
                      }`}
                      textClassName="text-sm font-semibold"
                    />
                    {isPeerOnline ? (
                      <span
                        className="absolute bottom-0 right-0 size-3 rounded-full bg-emerald-500 ring-2 ring-card shadow-sm"
                        title={t('messages.presence.online', { defaultValue: 'Çevrimiçi' })}
                      />
                    ) : null}
                    {conversation.unreadCount ? (
                      <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
                        {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="flex min-w-0 items-center gap-1 text-sm font-semibold"><span className="truncate">{getFullName(peer)}</span><VerifiedBadge user={peer} size="xs" /></p>
                      <span
                        className={`shrink-0 text-[11px] ${
                          isActive
                            ? 'text-muted'
                            : 'text-soft'
                        }`}
                      >
                        {conversation.lastMessageAt
                          ? formatClockTime(conversation.lastMessageAt)
                          : '--:--'}
                      </span>
                    </div>
                    <p
                      className={`mt-1 truncate text-sm ${
                        isActive
                          ? 'text-muted'
                          : 'text-muted'
                      }`}
                    >
                      {typingUsersMap[peerId] ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                          <span className="italic">{t('messages.typing', { defaultValue: 'Yazıyor...' })}</span>
                          <span className="inline-flex items-center gap-0.5">
                            <span className="size-1 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.3s]" />
                            <span className="size-1 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.15s]" />
                            <span className="size-1 rounded-full bg-emerald-500 animate-bounce" />
                          </span>
                        </span>
                      ) : (
                        conversation.lastMessagePreview || t('messages.noMessagesYet')
                      )}
                    </p>
                  </div>
                </button>

                <div className="relative shrink-0" data-conversation-menu-shell="true">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenConversationMenuId((current) =>
                        current === conversation.id ? '' : conversation.id,
                      )
                    }
                    className={`grid size-10 place-items-center cursor-pointer rounded-full transition ${
                      isActive
                        ? 'text-muted hover:bg-[rgb(var(--rgb-card)/0.1)]'
                        : 'text-soft hover:bg-secondary hover:text-text'
                    }`}
                    aria-label={t('messages.conversationActions')}
                  >
                    <MoreIcon />
                  </button>

                  {openConversationMenuId === conversation.id ? (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-20 w-[190px] overflow-hidden rounded-lg border border-border bg-card py-2 shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
                      <button
                        type="button"
                        onClick={() => handleMarkConversationRead(conversation.id)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                      >
                        <CheckIcon />
                        <span>{t('messages.markRead')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleHideConversation(conversation.id)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                      >
                        <TrashIcon />
                        <span>{t('messages.deleteConversation')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBlockConversation(conversation.id)}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-rose-600 transition hover:bg-rose-50 dark:hover:bg-zinc-900"
                      >
                        <InfoIcon />
                        <span>{t('messages.block')}</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </aside>
  )
}
