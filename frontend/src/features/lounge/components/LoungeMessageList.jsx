import { useTranslation } from 'react-i18next'
import AudioMessagePlayer from '../../../components/media/AudioMessagePlayer.jsx'
import { CheckIcon } from '../../../pages/MessagesPageIcons.jsx'
import { getAvatarByKey } from '../../../services/anonymousService.js'
import { resolveMediaUrl } from '../../../utils/media.js'

// Moved out of AnonymousLoungePage unchanged; every value it needs comes in as a prop.
export default function LoungeMessageList({
  activeDirectSession,
  activeMenuId,
  anonProfile,
  directMessages,
  isPeerTyping,
  messagesContainerRef,
  messagesEndRef,
  promptDeleteMessage,
  roomMessages,
  setActiveMenuId,
  user,
}) {
  const { t } = useTranslation()

  return (
    <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 overscroll-contain">
      {(activeDirectSession ? directMessages : roomMessages).length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-center text-muted text-xs py-10">
          <span className="text-3xl mb-2">💬</span>
          <p>{t('lounge.messages.empty', { defaultValue: 'Henüz mesaj yok. İlk mesajı sen gönder!' })}</p>
          <p className="text-[10px] opacity-75 mt-1">
            {t('lounge.messages.emptySub', { defaultValue: 'Kimliğin gizlidir, sadece anonim rumuzun görünür.' })}
          </p>
        </div>
      ) : (
        (activeDirectSession ? directMessages : roomMessages).map((msg) => {
          const isMe =
            (anonProfile && msg.senderAnonymousId === anonProfile.anonymousId) ||
            msg.senderAnonymousId === 'me'
          const avatar = getAvatarByKey(msg.senderAvatar)
          const isMenuOpen = activeMenuId === `msg_${msg.id}`

          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div
                className="size-8 rounded-md flex items-center justify-center text-sm shadow-sm shrink-0"
                style={{ background: avatar.bgStyle }}
              >
                {avatar.emoji}
              </div>
              <div
                className={`relative max-w-[80%] sm:max-w-[70%] rounded-md px-3.5 py-2 text-xs shadow-sm ${
                  isMe
                    ? 'bg-primary !text-white rounded-tr-none'
                    : 'bg-secondary border border-border text-text rounded-tl-none'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-bold text-[11px] ${
                        isMe ? 'opacity-90' : 'text-primary'
                      }`}
                    >
                      {isMe ? t('lounge.messages.you', { defaultValue: 'Sen' }) : msg.senderAlias}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[9px] opacity-60">
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMe && activeDirectSession && (
                        <span
                          className="inline-flex items-center ml-1"
                          title={
                            msg.status === 'read'
                              ? t('lounge.messages.seen', { defaultValue: 'Görüldü' })
                              : msg.status === 'delivered'
                              ? t('lounge.messages.delivered', { defaultValue: 'İletildi' })
                              : t('lounge.messages.sent', { defaultValue: 'Gönderildi' })
                          }
                        >
                          {msg.status === 'read' ? (
                            /* Çift Mavi Tik (Görüldü) - Parlak gökyüzü mavisi ve net çift vuruş */
                            <CheckIcon
                              double
                              className="size-4 text-cyan-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)] stroke-[2.5]"
                            />
                          ) : msg.status === 'delivered' ? (
                            /* Çift Gri Tik (İletildi) - Belirgin, parlak ve net çift vuruş */
                            <CheckIcon
                              double
                              className="size-4 text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)] stroke-[2.2]"
                            />
                          ) : (
                            /* Tek Tik (Gönderildi) - Net tek vuruş */
                            <CheckIcon
                              double={false}
                              className="size-3.5 text-white/75 drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)] stroke-[2.2]"
                            />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 3 Nokta ⋮ Menüsü (Kullanıcının kendi mesajları veya Admin için silme) */}
                  {(isMe || user?.role === 'admin') && (
                    <div className="relative" data-dropdown-container>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveMenuId(isMenuOpen ? null : `msg_${msg.id}`)
                        }}
                        className="opacity-70 hover:opacity-100 p-0.5 rounded transition-opacity"
                        title={t('lounge.messages.actions', { defaultValue: 'İşlemler' })}
                        aria-label={t('lounge.messages.actions', { defaultValue: 'Mesaj İşlemleri' })}
                      >
                        <svg className="size-3.5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                        </svg>
                      </button>

                      {isMenuOpen && (
                        <div
                          className="absolute right-0 top-full mt-1 z-30 w-36 rounded-md bg-card border border-border shadow-lg py-1 text-xs text-text"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => promptDeleteMessage(msg.id)}
                            className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-secondary flex items-center gap-2 transition-colors font-semibold"
                          >
                            <span>🗑️</span>
                            <span>
                              {user?.role === 'admin' && !isMe
                                ? 'Sil (Admin)'
                                : t('lounge.messages.delete', { defaultValue: 'Mesajı Sil' })}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Media display (Image & Audio) */}
                {Array.isArray(msg.media) && msg.media.length > 0 && (
                  <div className="mb-2 space-y-1.5">
                    {msg.media.map((item, idx) => {
                      if (item.type === 'image') {
                        return (
                          <div key={idx} className="relative overflow-hidden rounded-md border border-border/50 max-w-xs">
                            <img
                              src={resolveMediaUrl(item.url)}
                              alt="Anonim Medya"
                              className="max-h-60 w-auto object-cover rounded-md cursor-pointer hover:opacity-95 transition-opacity"
                              onClick={() => window.open(resolveMediaUrl(item.url), '_blank')}
                            />
                          </div>
                        )
                      }
                      if (item.type === 'audio') {
                        return (
                          <div key={idx} className="py-1">
                            <AudioMessagePlayer
                              src={resolveMediaUrl(item.url)}
                              duration={item.durationSeconds || 0}
                              isMine={isMe}
                            />
                          </div>
                        )
                      }
                      return null
                    })}
                  </div>
                )}

                {msg.text ? (
                  <p className="leading-relaxed break-words text-sm">
                    {msg.text.split(/(@[a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ]+)/g).map((part, pIdx) => {
                      if (part.startsWith('@')) {
                        const mentionedAlias = part.slice(1).toLowerCase()
                        const isMyMention =
                          anonProfile?.alias &&
                          mentionedAlias === anonProfile.alias.toLowerCase()
                        return (
                          <span
                            key={pIdx}
                            className={`inline-block font-bold px-1 py-0.5 rounded text-xs transition-colors ${
                              isMyMention
                                ? isMe
                                  ? 'bg-white/30 text-white underline underline-offset-2'
                                  : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                                : isMe
                                ? 'bg-white/20 text-white'
                                : 'bg-primary/10 text-primary font-medium'
                            }`}
                          >
                            {part}
                          </span>
                        )
                      }
                      return part
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          )
        })
      )}

      {/* Typing Indicator Bubble */}
      {isPeerTyping && activeDirectSession && (
        <div className="flex items-end gap-2.5 justify-start transition-all duration-300">
          <div
            className="size-8 rounded-md flex items-center justify-center text-sm shadow-sm shrink-0 mb-0.5"
            style={{ background: getAvatarByKey(activeDirectSession.partner?.avatarKey).bgStyle }}
          >
            {getAvatarByKey(activeDirectSession.partner?.avatarKey).emoji}
          </div>
          <div className="rounded-2xl rounded-bl-sm border border-purple-300 dark:border-purple-500/40 bg-purple-100/90 dark:bg-purple-950/60 px-3.5 py-2.5 shadow-sm flex items-center gap-2.5">
            <span className="text-xs font-bold text-purple-950 dark:text-purple-200">
              {t('lounge.messages.typing', { defaultValue: 'Yazıyor...' })}
            </span>
            <div className="flex items-center gap-1.5 py-0.5">
              <span className="size-2 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce [animation-delay:-0.3s]" />
              <span className="size-2 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce [animation-delay:-0.15s]" />
              <span className="size-2 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce" />
            </div>
          </div>
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  )
}
