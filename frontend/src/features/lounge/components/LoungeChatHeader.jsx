import { useTranslation } from 'react-i18next'
import { PhoneIcon } from '../../../pages/MessagesPageIcons.jsx'
import { getAvatarByKey } from '../../../services/anonymousService.js'

// Moved out of AnonymousLoungePage unchanged; every value it needs comes in as a prop.
export default function LoungeChatHeader({
  activeDirectSession,
  activeMenuId,
  anonCallState,
  anonProfile,
  handleDeleteDirectChat,
  handleToggleJoinRoom,
  handleToggleMuteRoom,
  handleTriggerRevealModal,
  isPeerTyping,
  joinedRoomIds,
  mutedRoomIds,
  myRequestedReveal,
  partnerRequestedReveal,
  promptBlockUser,
  promptDeleteRoom,
  revealedUsers,
  selectedRoom,
  setActiveMenuId,
  setMembersModalOpen,
  setMobileTab,
  startAnonymousCall,
  user,
}) {
  const { t } = useTranslation()

  return (
    <div className="h-14 px-3 sm:px-4 border-b border-border flex items-center justify-between bg-[rgb(var(--rgb-card)/0.95)] sm:bg-secondary/30 backdrop-blur sm:backdrop-blur-none rounded-t-none sm:rounded-t-md shrink-0">
      {activeDirectSession ? (
        // 1-on-1 Header
        <div className="flex items-center justify-between w-full min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileTab('rooms')}
              className="lg:hidden size-8 rounded-md border border-border bg-secondary/80 flex items-center justify-center text-text hover:bg-secondary hover:text-primary transition-all shrink-0 mr-0.5"
              aria-label={t('common.back', { defaultValue: 'Geri Dön' })}
              title={t('lounge.header.backToChats', { defaultValue: 'Sohbet Listesine Dön' })}
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div
              className="size-8 sm:size-9 rounded-md flex items-center justify-center text-base sm:text-lg shadow-sm shrink-0"
              style={{ background: getAvatarByKey(activeDirectSession.partner?.avatarKey).bgStyle }}
            >
              {getAvatarByKey(activeDirectSession.partner?.avatarKey).emoji}
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-text truncate">
                {activeDirectSession.partner?.alias}
              </h3>
              {isPeerTyping ? (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/70 border border-purple-400/60 dark:border-purple-600/50 text-purple-900 dark:text-purple-200 font-bold text-[10px] sm:text-[11px] shadow-xs animate-pulse">
                    <span className="relative flex size-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-500 opacity-75"></span>
                      <span className="relative inline-flex rounded-full size-2 bg-purple-600 dark:bg-purple-400"></span>
                    </span>
                    <span>{t('lounge.messages.typing', { defaultValue: 'Yazıyor...' })}</span>
                  </span>
                </div>
              ) : (
                <p className="text-[10px] sm:text-[11px] text-muted truncate">
                  {activeDirectSession.partner?.gender === 'female' ? t('lounge.genders.female', { defaultValue: 'Kadın 👩' }) : activeDirectSession.partner?.gender === 'male' ? t('lounge.genders.male', { defaultValue: 'Erkek 👨' }) : t('lounge.genders.unspecified', { defaultValue: 'Gizli' })} • {activeDirectSession.partner?.ageRange}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Sesli Arama Butonu */}
            <button
              type="button"
              onClick={startAnonymousCall}
              disabled={anonCallState !== 'idle'}
              className="rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 p-1.5 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors disabled:opacity-40"
              title={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
              aria-label={t('calling.voiceCall', { defaultValue: 'Sesli Arama' })}
            >
              <PhoneIcon className="size-3.5 sm:size-4" />
              <span className="hidden sm:inline">{t('calling.voiceCall', { defaultValue: 'Ara' })}</span>
            </button>

            {/* Reveal Identity Button */}
            {!revealedUsers ? (
              <button
                type="button"
                onClick={handleTriggerRevealModal}
                disabled={myRequestedReveal}
                className={`rounded-md px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1 ${
                  myRequestedReveal
                    ? 'bg-secondary text-muted border border-border cursor-not-allowed opacity-75'
                    : partnerRequestedReveal
                    ? 'bg-emerald-600 hover:bg-emerald-700 !text-white shadow-sm animate-pulse'
                    : 'border border-border bg-secondary text-text hover:bg-secondary-hover'
                }`}
                title={
                  myRequestedReveal
                    ? t('lounge.reveal.tooltipWaiting', { defaultValue: 'Karşı tarafın onaylaması bekleniyor...' })
                    : partnerRequestedReveal
                    ? t('lounge.reveal.tooltipAccept', { defaultValue: 'Karşı taraf gerçek kimlikleri açmak istiyor! Tıklayarak onaylayın.' })
                    : t('lounge.reveal.tooltipDefault', { defaultValue: 'İki taraf da kabul ederse gerçek sosyal medya profilleriniz açılır!' })
                }
              >
                <span>🎭</span>
                <span>
                  {myRequestedReveal
                    ? t('lounge.reveal.waiting', { defaultValue: 'Bekleniyor...' })
                    : partnerRequestedReveal
                    ? t('lounge.reveal.acceptButton', { defaultValue: 'Maske (Kabul Et)' })
                    : t('lounge.reveal.revealButton', { defaultValue: 'Maske' })}
                </span>
              </button>
            ) : null}


            {/* Dikey 3 Nokta ⋮ Menüsü (Sohbeti Sil / Kullanıcı Engelleme) */}
            <div className="relative shrink-0" data-dropdown-container>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setActiveMenuId(activeMenuId === 'direct_header' ? null : 'direct_header')
                }}
                className="size-8 rounded-md border border-border bg-secondary/80 flex items-center justify-center text-text hover:bg-secondary hover:text-primary transition-all shrink-0"
                title={t('lounge.header.otherOptions', { defaultValue: 'Diğer Seçenekler' })}
                aria-label={t('lounge.header.chatOptions', { defaultValue: 'Sohbet Seçenekleri' })}
              >
                <svg className="size-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                </svg>
              </button>

              {activeMenuId === 'direct_header' && (
                <div
                  className="absolute right-0 top-full mt-2 z-50 w-48 rounded-xl bg-card border border-border shadow-xl py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100 divide-y divide-border/40"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="py-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteDirectChat(
                          activeDirectSession.chatKey || activeDirectSession.sessionId,
                        )
                      }
                      className="w-full text-left px-3.5 py-2 text-text hover:bg-secondary flex items-center gap-2.5 transition-colors font-medium"
                    >
                      <span className="text-sm">🗑️</span>
                      <span>{t('lounge.chats.deleteChatTitle', { defaultValue: 'Sohbeti Sil' })}</span>
                    </button>
                  </div>
                  <div className="py-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        promptBlockUser(
                          activeDirectSession.partner?.anonymousId,
                          activeDirectSession.partner?.alias,
                        )
                      }
                      className="w-full text-left px-3.5 py-2 text-red-500 hover:bg-destructive/10 flex items-center gap-2.5 transition-colors font-semibold"
                    >
                      <span className="text-sm">🚫</span>
                      <span>{t('lounge.chats.blockUser', { defaultValue: 'Kullanıcıyı Engelle' })}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : selectedRoom ? (
        // Room Header
        <div className="flex items-center justify-between w-full min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileTab('rooms')}
              className="lg:hidden size-8 rounded-md border border-border bg-secondary/80 flex items-center justify-center text-text hover:bg-secondary hover:text-primary transition-all shrink-0 mr-0.5"
              aria-label={t('common.back', { defaultValue: 'Geri Dön' })}
              title={t('lounge.header.backToRooms', { defaultValue: 'Odalara Dön' })}
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <span className="text-xl sm:text-2xl shrink-0">{selectedRoom.icon}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs sm:text-sm font-bold text-text truncate">{selectedRoom.name}</h3>
                <span className="text-[10px] text-muted flex items-center gap-1 shrink-0">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  {selectedRoom.activeCount || 1} {t('lounge.rooms.live', { defaultValue: 'canlı' })}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-muted truncate">
                {selectedRoom.topic}
              </p>
            </div>
          </div>

          {/* Katıl / Katıldın Butonu */}
          <button
            type="button"
            onClick={() => handleToggleJoinRoom(selectedRoom.id)}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all shrink-0 ml-auto mr-1.5 ${
              joinedRoomIds.includes(selectedRoom.id)
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30'
                : 'bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20'
            }`}
            title={
              joinedRoomIds.includes(selectedRoom.id)
                ? t('lounge.rooms.leaveTitle', { defaultValue: 'Ayrılmak için tıklayın' })
                : t('lounge.rooms.joinTitle', { defaultValue: 'Odaya katılın' })
            }
          >
            <span>{joinedRoomIds.includes(selectedRoom.id) ? '✓' : '+'}</span>
            <span>
              {joinedRoomIds.includes(selectedRoom.id)
                ? t('lounge.rooms.joined', { defaultValue: 'Katıldın' })
                : t('lounge.rooms.join', { defaultValue: 'Katıl' })}
            </span>
          </button>

          {/* Sessize Al / Aç (Mute) Butonu */}
          <button
            type="button"
            onClick={() => handleToggleMuteRoom(selectedRoom.id)}
            className={`inline-flex items-center justify-center size-8 rounded-md border transition-all shrink-0 mr-1.5 ${
              mutedRoomIds.includes(selectedRoom.id)
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-500'
                : 'border-border bg-secondary/80 text-muted hover:text-text hover:bg-secondary'
            }`}
            title={
              mutedRoomIds.includes(selectedRoom.id)
                ? t('lounge.rooms.unmute', { defaultValue: 'Bildirimleri Aç' })
                : t('lounge.rooms.mute', { defaultValue: 'Sessize Al' })
            }
          >
            <span className="text-sm">{mutedRoomIds.includes(selectedRoom.id) ? '🔕' : '🔔'}</span>
          </button>

          {/* Anlık Üye Sayısı ve Oda Üyeleri Modalı Butonu */}
          <button
            type="button"
            onClick={() => setMembersModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/80 px-2.5 py-1 text-xs font-semibold text-text hover:bg-secondary hover:text-primary transition-all shrink-0 mr-1.5"
            title={t('lounge.roomMembers.title', { defaultValue: 'Oda Üyeleri' })}
          >
            <svg className="size-3.5 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
            </svg>
            <span>{selectedRoom.activeCount || 1}</span>
          </button>

          {/* Oda Kurucusu veya Admin Özel Dikey 3 Nokta ⋮ Menüsü (Odayı Silme) */}
          {!selectedRoom.isSystem &&
            (selectedRoom.createdBy === (user?.id || user?._id) ||
              selectedRoom.creatorAlias === anonProfile?.alias ||
              user?.role === 'admin') && (
              <div className="relative shrink-0 ml-2" data-dropdown-container>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setActiveMenuId(
                      activeMenuId === `room_${selectedRoom.id}`
                        ? null
                        : `room_${selectedRoom.id}`,
                    )
                  }}
                  className="size-8 rounded-md border border-border bg-secondary/80 flex items-center justify-center text-text hover:bg-secondary hover:text-red-500 transition-all shrink-0"
                  title={t('lounge.rooms.options', { defaultValue: 'Oda Seçenekleri' })}
                  aria-label={t('lounge.rooms.options', { defaultValue: 'Oda Seçenekleri' })}
                >
                  <svg className="size-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                  </svg>
                </button>

                {activeMenuId === `room_${selectedRoom.id}` && (
                  <div
                    className="absolute right-0 top-full mt-2 z-50 w-44 rounded-xl bg-card border border-border shadow-xl py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => promptDeleteRoom(selectedRoom)}
                      className="w-full text-left px-3.5 py-2 text-red-500 hover:bg-destructive/10 flex items-center gap-2.5 transition-colors font-semibold"
                    >
                      <span className="text-sm">🗑️</span>
                      <span>
                        {user?.role === 'admin' &&
                        selectedRoom.createdBy !== (user?.id || user?._id)
                          ? 'Odayı Kapat (Admin)'
                          : t('lounge.rooms.deleteRoom', { defaultValue: 'Odayı Sil' })}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
        </div>
      ) : (
        <div className="text-xs text-muted">{t('lounge.rooms.selectRoom', { defaultValue: 'Bir oda seçin' })}</div>
      )}
    </div>
  )
}
