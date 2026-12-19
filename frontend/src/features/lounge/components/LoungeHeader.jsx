import { useTranslation } from 'react-i18next'
import { getAvatarByKey } from '../../../services/anonymousService.js'

// Moved out of AnonymousLoungePage unchanged; every value it needs comes in as a prop.
export default function LoungeHeader({
  activeMenuId,
  allPendingRoomRequests,
  anonProfile,
  currentAvatar,
  handleAcceptDirectRequest,
  handleApproveRoomJoinRequest,
  handleFastRandomize,
  handleRejectDirectRequest,
  handleRejectRoomJoinRequest,
  handleToggleQuickMatch,
  incomingDirectRequest,
  isAuthenticated,
  isMatching,
  mobileTab,
  onlineRadarUsers,
  openSelectedChat,
  rooms,
  setActiveMenuId,
  setGateActionLabel,
  setGateModalOpen,
  setProfileModalOpen,
  setShowExitConfirmModal,
  unreadDirectChats,
  unreadNotificationsCount,
}) {
  const { t } = useTranslation()

  return (
    <header className={`fixed top-0 inset-x-0 z-50 h-14 border-b border-border bg-[rgb(var(--rgb-card)/0.95)] backdrop-blur px-3 sm:px-4 items-center justify-between gap-3 shadow-sm ${mobileTab === 'chat' ? 'hidden lg:flex' : 'flex'}`}>
      {/* Left: Geri Dön Butonu & Başlık */}
      {/* Left: Geri Dön Butonu & Başlık */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setShowExitConfirmModal(true)}
          className="size-8 sm:size-9 rounded-md border border-border bg-secondary/80 flex items-center justify-center text-text hover:bg-secondary hover:text-primary transition-all shrink-0 shadow-sm"
          title={t('lounge.header.backToNest', { defaultValue: "Nest Social'e Dön" })}
          aria-label={t('lounge.header.backToNest', { defaultValue: "Nest Social'e Dön" })}
        >
          <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>

        <span className="hidden md:block h-5 w-px bg-border shrink-0" />

        <div className="flex flex-col justify-center min-w-0">
          <span className="text-xs sm:text-sm font-bold text-text truncate">
            {t('lounge.header.title', { defaultValue: 'Gizli Profil & Anonim Lounge' })}
          </span>
          <p className="hidden xl:block text-[11px] text-muted truncate max-w-[340px]">
            {t('lounge.header.subtitle', {
              defaultValue:
                'Burada kimliğin tamamen gizli! Gerçek profilin gizlenir, otomatik rumuzla sohbet edersin.',
            })}
          </p>
        </div>
      </div>

      {/* Center: Live Stats (Desktop) */}
      <div className="hidden lg:flex items-center gap-2 text-xs text-muted shrink-0">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1">
          <span className="size-2 rounded-full bg-emerald-500" />
          <strong className="text-text">{onlineRadarUsers.length + 1}</strong>
          <span className="text-[11px]">
            {t('lounge.header.onlineCount', { defaultValue: 'Çevrimiçi Anonim' })}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1">
          <span className="size-2 rounded-full bg-primary" />
          <strong className="text-text">{rooms.length}</strong>
          <span className="text-[11px]">
            {t('lounge.header.roomCount', { defaultValue: 'Aktif Sohbet Odası' })}
          </span>
        </span>
      </div>

      {/* Right: Quick Match + Secret Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Kader Çarkı Butonu (Mobilde Sadece İkon, Masaüstünde Metinle) */}
        <button
          type="button"
          onClick={handleToggleQuickMatch}
          className={`inline-flex items-center justify-center rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all shadow-xs shrink-0 ${
            isMatching
              ? 'border border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-400 animate-pulse'
              : 'border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 active:scale-95'
          }`}
          title={t('lounge.header.wheelTitle', { defaultValue: 'Kader Çarkı: Hızlı Eşleş' })}
        >
          <span className={`text-sm ${isMatching ? 'animate-spin inline-block' : ''}`}>🎡</span>
          <span className="hidden md:inline ml-1.5 font-medium">
            {isMatching
              ? t('lounge.header.matching', { defaultValue: 'Eşleşiyor...' })
              : t('lounge.header.wheelBtn', { defaultValue: 'Kader Çarkı' })}
          </span>
        </button>

        {/* Bildirim İkonu & Paneli */}
        {isAuthenticated && (
          <div className="relative shrink-0" data-dropdown-container>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setActiveMenuId(activeMenuId === 'lounge_notifications' ? null : 'lounge_notifications')
              }}
              className={`relative size-8 sm:size-9 rounded-md border flex items-center justify-center transition-all ${
                unreadNotificationsCount > 0
                  ? 'border-primary/50 bg-primary/10 text-primary hover:bg-primary/20'
                  : 'border-border bg-secondary/80 text-text hover:bg-secondary hover:text-primary'
              }`}
              title={t('lounge.notifications.title', { defaultValue: 'Gölge Bildirimleri' })}
              aria-label={t('lounge.notifications.title', { defaultValue: 'Gölge Bildirimleri' })}
            >
              <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 size-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-card animate-pulse">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Bildirim Paneli Dropdown */}
            {activeMenuId === 'lounge_notifications' && (
              <div
                className="absolute right-0 top-full mt-2 z-40 w-72 sm:w-80 rounded-md bg-card border border-border shadow-2xl overflow-hidden text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-3 py-2.5 bg-secondary/60 border-b border-border flex items-center justify-between">
                  <span className="font-bold text-text flex items-center gap-1.5">
                    <span>🔔</span>
                    <span>{t('lounge.notifications.title', { defaultValue: 'Gölge Bildirimleri' })}</span>
                  </span>
                  {unreadNotificationsCount > 0 && (
                    <span className="rounded-full bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 text-[10px] font-bold">
                      {unreadNotificationsCount} yeni
                    </span>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-border/50">
                  {/* Gelen Sohbet İsteği Varsa */}
                  {incomingDirectRequest && (
                    <div className="p-3 bg-primary/5 hover:bg-primary/10 transition-colors">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="size-8 rounded-md flex items-center justify-center text-sm shrink-0"
                          style={{ background: getAvatarByKey(incomingDirectRequest.avatarKey).bgStyle }}
                        >
                          {getAvatarByKey(incomingDirectRequest.avatarKey).emoji}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-text truncate">{incomingDirectRequest.alias}</p>
                          <p className="text-[11px] text-muted truncate">
                            {t('lounge.notifications.requestReceived', { defaultValue: 'Sizinle sohbet başlatmak istiyor' })}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null)
                            handleAcceptDirectRequest()
                          }}
                          className="flex-1 rounded-md bg-primary py-1 text-[11px] font-bold !text-white hover:bg-primary-hover transition-colors"
                        >
                          {t('lounge.actions.accept', { defaultValue: 'Kabul Et' })}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuId(null)
                            handleRejectDirectRequest()
                          }}
                          className="flex-1 rounded-md border border-border bg-secondary py-1 text-[11px] font-semibold text-text hover:bg-secondary-hover transition-colors"
                        >
                          {t('lounge.actions.reject', { defaultValue: 'Reddet' })}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Okunmamış Mesajı Olan Sohbetler */}
                  {unreadDirectChats.length > 0 ? (
                    unreadDirectChats.map((chat) => (
                      <div
                        key={chat.chatKey || chat.sessionId}
                        onClick={() => {
                          setActiveMenuId(null)
                          openSelectedChat(chat)
                        }}
                        className="p-3 hover:bg-secondary/60 cursor-pointer flex items-center gap-2.5 transition-colors"
                      >
                        <div
                          className="size-8 rounded-md flex items-center justify-center text-sm shrink-0"
                          style={{ background: getAvatarByKey(chat.partner?.avatarKey).bgStyle }}
                        >
                          {getAvatarByKey(chat.partner?.avatarKey).emoji}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-text truncate">{chat.partner?.alias}</span>
                            <span className="rounded-full bg-primary text-white text-[9px] font-bold px-1.5 py-0.2">
                              {chat.unreadCount || 1}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted truncate">
                            {chat.lastMessage?.text || (chat.lastMessage?.hasMedia ? '📷 Medya' : '') || t('lounge.notifications.newMessage', { defaultValue: 'Yeni mesaj' })}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : null}

                  {/* Gelen Gizli Oda Katılma İstekleri (Yalnızca Oda Yöneticisine) */}
                  {allPendingRoomRequests.length > 0 &&
                    allPendingRoomRequests.map((req) => {
                      const avatar = getAvatarByKey(req.avatarKey)
                      const genderText =
                        req.gender === 'female'
                          ? t('lounge.profileModal.femaleGender', { defaultValue: 'Kadın' })
                          : req.gender === 'male'
                            ? t('lounge.profileModal.maleGender', { defaultValue: 'Erkek' })
                            : null
                      const ageText =
                        req.ageRange && req.ageRange !== 'unspecified'
                          ? `${req.ageRange} Yaş`
                          : null
                      const reqTime = req.requestedAt
                        ? new Date(req.requestedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''

                      return (
                        <div
                          key={`${req.roomId}_${req.anonymousId}`}
                          className="p-3 bg-purple-500/5 hover:bg-purple-500/10 transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className="size-8 rounded-md flex items-center justify-center text-sm shrink-0"
                              style={{ background: avatar.bgStyle }}
                            >
                              {avatar.emoji}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-text truncate">{req.alias}</span>
                                {reqTime && (
                                  <span className="text-[10px] text-muted shrink-0">{reqTime}</span>
                                )}
                              </div>
                              <p className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold truncate">
                                "{req.roomName}" {t('lounge.notifications.roomJoinRequest', { defaultValue: 'odasına katılmak istiyor' })}
                              </p>
                              <div className="flex items-center gap-1.5 text-[10px] text-muted mt-0.5">
                                {genderText && <span>{genderText}</span>}
                                {genderText && ageText && <span>•</span>}
                                {ageText && <span>{ageText}</span>}
                                {!genderText && !ageText && (
                                  <span>{t('lounge.notifications.noDetails', { defaultValue: 'Detay belirtilmemiş' })}</span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="mt-2.5 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                handleApproveRoomJoinRequest(req.roomId, req.anonymousId)
                              }}
                              className="flex-1 rounded-md bg-emerald-600 py-1 text-[11px] font-bold !text-white hover:bg-emerald-500 transition-colors"
                            >
                              {t('lounge.actions.accept', { defaultValue: 'Onayla' })}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleRejectRoomJoinRequest(req.roomId, req.anonymousId)
                              }}
                              className="flex-1 rounded-md border border-border bg-secondary py-1 text-[11px] font-semibold text-text hover:bg-secondary-hover transition-colors"
                            >
                              {t('lounge.actions.reject', { defaultValue: 'Reddet' })}
                            </button>
                          </div>
                        </div>
                      )
                    })}

                  {/* Boş Durum */}
                  {!incomingDirectRequest &&
                    unreadDirectChats.length === 0 &&
                    allPendingRoomRequests.length === 0 && (
                      <div className="py-8 text-center text-muted">
                        <span className="text-2xl block mb-1">🔕</span>
                        <p className="font-semibold text-text">{t('lounge.notifications.empty', { defaultValue: 'Yeni bildiriminiz yok' })}</p>
                        <p className="text-[10px] mt-0.5 opacity-75">{t('lounge.notifications.emptySub', { defaultValue: 'Gelen mesaj ve katılım istekleri burada görünür' })}</p>
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Profil Alanı */}
        {isAuthenticated && anonProfile ? (
          <>
            {/* Mobilde Profil Alanı: Sadece Avatar (Tıklandığında Düzenleme Modalını Açar) */}
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="md:hidden size-8 rounded-md flex items-center justify-center text-lg shadow-xs border border-border shrink-0 active:scale-95 transition-transform"
              style={{ background: currentAvatar.bgStyle }}
              title={`${anonProfile.alias} - ${t('lounge.actions.save', { defaultValue: 'Profili Düzenle' })}`}
              aria-label={t('lounge.profileModal.title', { defaultValue: 'Gizli Profili Düzenle' })}
            >
              {currentAvatar.emoji}
            </button>

            {/* Masaüstünde Kullanıcı Bilgisi ve Düzenle Butonu */}
            <div className="hidden md:flex items-center gap-2 rounded-md border border-border bg-secondary/80 px-2.5 py-1">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="size-8 rounded-md flex items-center justify-center text-base shadow-sm shrink-0 hover:opacity-90 transition-opacity"
                style={{ background: currentAvatar.bgStyle }}
                title={t('lounge.profileModal.title', { defaultValue: 'Profili Düzenle' })}
              >
                {currentAvatar.emoji}
              </button>
              <div className="flex flex-col text-left max-w-[120px] lg:max-w-[150px]">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-text truncate">
                    {anonProfile.alias}
                  </span>
                  <button
                    type="button"
                    onClick={handleFastRandomize}
                    className="text-muted hover:text-text text-xs transition-transform active:rotate-180"
                    title={t('lounge.profileModal.refresh', { defaultValue: 'Yeni Rumuz Çevir' })}
                  >
                    🎲
                  </button>
                </div>
                <span className="text-[10px] text-muted truncate">
                  {anonProfile.status || t('lounge.profileModal.defaultStatus', { defaultValue: 'Yeni katıldım 🌟' })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-text hover:bg-secondary transition-colors shrink-0"
              >
                {t('common.edit', { defaultValue: 'Düzenle' })}
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setGateActionLabel(t('lounge.gateModal.defaultAction', { defaultValue: 'Anonim Lounge’a Katılmak İçin' }))
              setGateModalOpen(true)
            }}
            className="rounded-md bg-primary px-2.5 sm:px-3 py-1.5 text-xs font-semibold !text-white shadow hover:bg-primary-hover active:scale-95 transition-all flex items-center gap-1.5 shrink-0"
          >
            <span>🔐</span>
            <span className="hidden sm:inline">
              {t('lounge.header.loginToJoin', { defaultValue: 'Giriş Yaparak Katıl' })}
            </span>
            <span className="sm:hidden">
              {t('lounge.header.loginShort', { defaultValue: 'Giriş' })}
            </span>
          </button>
        )}
      </div>
    </header>
  )
}
