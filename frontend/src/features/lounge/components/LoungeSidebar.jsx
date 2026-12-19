import { useTranslation } from 'react-i18next'
import { getAvatarByKey } from '../../../services/anonymousService.js'

// Moved out of AnonymousLoungePage unchanged; every value it needs comes in as a prop.
export default function LoungeSidebar({
  activeDirectSession,
  activeMenuId,
  directChats,
  displayedRooms,
  filteredRadarUsers,
  handleDeleteDirectChat,
  handleRequestDirectChat,
  handleSelectChatFromList,
  handleSelectRoom,
  hasAnyRoomMention,
  isAuthenticated,
  joinedRoomIds,
  mobileTab,
  mutedRoomIds,
  onlineRadarUsers,
  promptBlockUser,
  radarFilter,
  requireAuth,
  roomFilter,
  roomUnreadMap,
  rooms,
  selectedRoom,
  setActiveMenuId,
  setCreateRoomModalOpen,
  setGateActionLabel,
  setGateModalOpen,
  setMobileTab,
  setRadarFilter,
  setRoomFilter,
  setSideTab,
  sideTab,
  totalUnreadDirectCount,
  totalUnreadRoomCount,
  typingSessionsMap,
}) {
  const { t } = useTranslation()

  return (
    <div
      className={`lg:col-span-5 rounded-none sm:rounded-md border-0 sm:border border-border bg-card flex flex-col h-full shadow-none sm:shadow-sm overflow-hidden min-h-0 ${
        mobileTab === 'chat' ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* Segmented Tab Header (Button Group: Odalar, Sohbet, Çevrimiçi) */}
      <div className="px-2 py-1.5 sm:px-3 sm:py-2 border-b border-border bg-secondary/30 flex items-center justify-between gap-1.5 shrink-0">
        <div className="flex items-center gap-0.5 sm:gap-1 bg-secondary p-0.5 rounded-md border border-border">
          <button
            type="button"
            onClick={() => {
              setSideTab('rooms')
              setMobileTab('rooms')
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-all relative flex items-center gap-1 ${
              sideTab === 'rooms'
                ? 'bg-card text-text shadow-sm border border-border'
                : 'text-muted hover:text-text'
            }`}
          >
            <span>{t('lounge.tabs.rooms', { defaultValue: 'Odalar' })} ({rooms.length})</span>
            {hasAnyRoomMention ? (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-extrabold flex items-center justify-center leading-none animate-pulse">
                @
              </span>
            ) : totalUnreadRoomCount > 0 ? (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                {totalUnreadRoomCount > 99 ? '99+' : totalUnreadRoomCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => {
              setSideTab('chats')
              setMobileTab('rooms')
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-all relative flex items-center gap-1 ${
              sideTab === 'chats'
                ? 'bg-card text-text shadow-sm border border-border'
                : 'text-muted hover:text-text'
            }`}
          >
            <span>{t('lounge.tabs.chats', { defaultValue: 'Sohbet' })} ({directChats.length})</span>
            {totalUnreadDirectCount > 0 && (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                {totalUnreadDirectCount > 99 ? '99+' : totalUnreadDirectCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSideTab('radar')
              setMobileTab('radar')
            }}
            className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-all ${
              sideTab === 'radar'
                ? 'bg-card text-text shadow-sm border border-border'
                : 'text-muted hover:text-text'
            }`}
          >
            {t('lounge.tabs.radar', { defaultValue: 'Çevrimiçi' })} ({onlineRadarUsers.length})
          </button>
        </div>

        {/* Action depending on active side tab */}
        {sideTab === 'rooms' && (
          <div className="flex items-center gap-1 shrink-0">
            <div className="flex gap-0.5 bg-secondary p-0.5 rounded-md text-[10px] border border-border shrink-0">
              <button
                type="button"
                onClick={() => setRoomFilter('all')}
                className={`px-1.5 py-0.5 rounded-md transition-colors ${roomFilter === 'all' ? 'bg-primary !text-white font-bold' : 'text-muted hover:text-text'}`}
              >
                {t('lounge.tabs.all', { defaultValue: 'Tümü' })}
              </button>
              <button
                type="button"
                onClick={() => setRoomFilter('joined')}
                className={`px-1.5 py-0.5 rounded-md transition-colors ${roomFilter === 'joined' ? 'bg-primary !text-white font-bold' : 'text-muted hover:text-text'}`}
              >
                {t('lounge.tabs.joined', { defaultValue: 'Katıldıklarım' })}
                {joinedRoomIds.length > 0 && ` (${joinedRoomIds.length})`}
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                requireAuth(
                  t('lounge.actions.createRoom', { defaultValue: 'Oda açmak için' }),
                  () => setCreateRoomModalOpen(true),
                )
              }
              className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/20 transition-colors shrink-0"
            >
              <span>+</span>
              <span>{t('lounge.actions.createRoom', { defaultValue: 'Oda Aç' })}</span>
            </button>
          </div>
        )}
        {sideTab === 'chats' && directChats.length > 0 && (
          <button
            type="button"
            onClick={() => setSideTab('radar')}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] sm:text-xs font-semibold text-text hover:bg-secondary transition-colors shrink-0"
          >
            <span>+</span>
            <span>{t('lounge.actions.newChat', { defaultValue: 'Yeni Sohbet' })}</span>
          </button>
        )}
        {sideTab === 'radar' && (
          <div className="flex gap-0.5 bg-secondary p-0.5 rounded-md text-[10px] border border-border shrink-0">
            <button
              type="button"
              onClick={() => setRadarFilter('all')}
              className={`px-1.5 py-0.5 rounded-md ${radarFilter === 'all' ? 'bg-primary !text-white font-bold' : 'text-muted'}`}
            >
              {t('lounge.tabs.all', { defaultValue: 'Tümü' })}
            </button>
            <button
              type="button"
              onClick={() => setRadarFilter('female')}
              className={`px-1.5 py-0.5 rounded-md ${radarFilter === 'female' ? 'bg-primary !text-white font-bold' : 'text-muted'}`}
            >
              {t('lounge.tabs.female', { defaultValue: 'Kadın 👩' })}
            </button>
            <button
              type="button"
              onClick={() => setRadarFilter('male')}
              className={`px-1.5 py-0.5 rounded-md ${radarFilter === 'male' ? 'bg-primary !text-white font-bold' : 'text-muted'}`}
            >
              {t('lounge.tabs.male', { defaultValue: 'Erkek 👨' })}
            </button>
          </div>
        )}
      </div>

      {/* List Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {sideTab === 'rooms' ? (
          /* Rooms List */
          displayedRooms.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              <p className="text-3xl mb-2">🚪</p>
              <p className="font-semibold text-text">
                {roomFilter === 'joined'
                  ? t('lounge.rooms.emptyJoined', { defaultValue: 'Henüz katıldığınız bir oda yok' })
                  : t('lounge.rooms.empty', { defaultValue: 'Henüz açık oda yok' })}
              </p>
              <p className="text-[11px] opacity-75 mt-1 max-w-[240px] mx-auto">
                {roomFilter === 'joined'
                  ? t('lounge.rooms.emptyJoinedSub', { defaultValue: 'Tüm Odalar sekmesinden odalara göz atıp katılabilirsiniz.' })
                  : t('lounge.rooms.emptySub', { defaultValue: 'İlk odayı sen açarak sohbeti başlatabilirsin!' })}
              </p>
              {roomFilter === 'joined' ? (
                <button
                  type="button"
                  onClick={() => setRoomFilter('all')}
                  className="mt-3.5 rounded-md bg-secondary border border-border px-3.5 py-1.5 text-xs font-semibold text-text hover:bg-secondary/70 transition-colors inline-block"
                >
                  {t('lounge.rooms.viewAll', { defaultValue: 'Tüm Odaları Gör' })}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!isAuthenticated) {
                      setGateActionLabel(t('lounge.gateModal.toCreateRoom', { defaultValue: 'Oda oluşturmak için giriş yapın' }))
                      setGateModalOpen(true)
                      return
                    }
                    setCreateRoomModalOpen(true)
                  }}
                  className="mt-3.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold !text-white shadow hover:bg-primary-hover transition-colors inline-block"
                >
                  {t('lounge.actions.newRoom', { defaultValue: 'Oda Oluştur' })}
                </button>
              )}
            </div>
          ) : (
            displayedRooms.map((room) => {
              const rId = room.id || room._id
              const isSelected = selectedRoom?.id === rId && !activeDirectSession
              const isJoined = joinedRoomIds.includes(rId)
              const isMuted = mutedRoomIds.includes(rId)
              const unreadData = roomUnreadMap[rId]
              const unreadCount = unreadData?.count || 0
              const hasMention = Boolean(unreadData?.hasMention)

              return (
                <div
                  key={rId}
                  onClick={() => handleSelectRoom(room)}
                  role="button"
                  tabIndex={0}
                  className={`relative flex items-center justify-between p-3 rounded-md cursor-pointer border transition-all duration-150 ${
                    isSelected
                      ? 'border-primary/50 bg-secondary/70 shadow-xs'
                      : 'border-border bg-card hover:bg-secondary/40 hover:border-border-strong'
                  }`}
                >
                  {/* Sol aktiflik gösterge çizgisi */}
                  {isSelected && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                  )}

                  <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                    <span className="text-2xl shrink-0">{room.icon || '💬'}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            isSelected ? 'text-primary' : 'text-text'
                          }`}
                        >
                          {room.name}
                        </span>
                        {isJoined && (
                          <span className="text-[10px] text-primary/80 font-bold shrink-0" title={t('lounge.rooms.joinedTitle', { defaultValue: 'Katıldınız' })}>
                            ✓
                          </span>
                        )}
                        {isMuted && (
                          <span className="text-[10px] text-muted shrink-0" title={t('lounge.rooms.mutedTitle', { defaultValue: 'Sessize alındı' })}>
                            🔕
                          </span>
                        )}
                        {room.isPrivate && (
                          <span className="rounded-md bg-purple-500/10 border border-purple-500/30 px-1.5 py-0.5 text-[9px] font-bold text-purple-600 dark:text-purple-400 shrink-0 inline-flex items-center gap-0.5">
                            <span>🔒</span>
                            <span>{t('lounge.rooms.private', { defaultValue: 'Gizli' })}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted line-clamp-1">
                        {room.lastMessageText ? (
                          <span className="text-text/80 font-medium">
                            <span className="text-muted font-normal">{room.lastMessageSender ? `${room.lastMessageSender}: ` : ''}</span>
                            {room.lastMessageText}
                          </span>
                        ) : (
                          room.topic || t('lounge.rooms.defaultTopic', { defaultValue: 'Genel anonim sohbet' })
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-1.5">
                    {hasMention ? (
                      <span className="h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs animate-pulse">
                        @
                      </span>
                    ) : unreadCount > 0 ? (
                      <span className="min-w-[18px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    ) : null}
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        isSelected
                          ? 'bg-primary/10 border-primary/20 text-primary'
                          : 'bg-secondary border-border text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          isSelected ? 'bg-primary animate-pulse' : 'bg-emerald-500'
                        }`}
                      />
                      {room.activeCount || 0}
                    </span>
                  </div>
                </div>
              )
            })
          )
        ) : sideTab === 'chats' ? (
          /* Chats List (Mesajlaşılan Kişiler) */
          directChats.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              <p className="text-3xl mb-2">💬</p>
              <p className="font-semibold text-text">{t('lounge.chats.empty', { defaultValue: 'Henüz sohbet geçmişiniz yok' })}</p>
              <p className="text-[11px] opacity-75 mt-1 max-w-[240px] mx-auto">
                {t('lounge.chats.emptySub', { defaultValue: 'Çevrimiçi sekmesindeki kullanıcılardan sohbet başlatabilir veya Kader Çarkı ile hemen eşleşebilirsiniz.' })}
              </p>
              <button
                type="button"
                onClick={() => setSideTab('radar')}
                className="mt-3.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-semibold !text-white shadow hover:bg-primary-hover transition-colors inline-block"
              >
                {t('lounge.chats.viewOnline', { defaultValue: 'Çevrimiçi Kullanıcıları Gör' })}
              </button>
            </div>
          ) : (
            directChats.map((chat) => {
              const isOnline = onlineRadarUsers.some(
                (u) => u.anonymousId === chat.partner?.anonymousId
              )
              const isCurrentActive =
                activeDirectSession &&
                (activeDirectSession.sessionId === chat.sessionId ||
                  activeDirectSession.partner?.anonymousId === chat.partner?.anonymousId)
              const avatar = getAvatarByKey(chat.partner?.avatarKey)

              return (
                <div
                  key={chat.partner?.anonymousId || chat.sessionId}
                  onClick={() => handleSelectChatFromList(chat)}
                  role="button"
                  tabIndex={0}
                  className={`relative flex items-center justify-between p-2.5 sm:p-3 rounded-md cursor-pointer border transition-all duration-150 ${
                    isCurrentActive
                      ? 'border-primary/50 bg-secondary/70 shadow-xs'
                      : 'border-border bg-card hover:bg-secondary/40 hover:border-border-strong'
                  }`}
                >
                  {/* Sol aktiflik gösterge çizgisi */}
                  {isCurrentActive && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-primary" />
                  )}

                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div
                        className="size-9 rounded-md flex items-center justify-center text-lg shadow-sm"
                        style={{ background: avatar.bgStyle }}
                      >
                        {avatar.emoji}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card ${
                          isOnline ? 'bg-emerald-500' : 'bg-zinc-400 dark:bg-zinc-600'
                        }`}
                        title={isOnline ? t('lounge.chats.online', { defaultValue: 'Çevrimiçi' }) : t('lounge.chats.offline', { defaultValue: 'Çevrimdışı' })}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-bold truncate ${
                            isCurrentActive ? 'text-primary' : 'text-text'
                          }`}
                        >
                          {chat.partner?.alias}
                        </span>
                        {isCurrentActive && (
                          <span className="rounded-md bg-primary/10 border border-primary/20 text-primary px-1.5 py-0.5 text-[9px] font-bold">
                            {t('lounge.chats.active', { defaultValue: 'Aktif' })}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted truncate max-w-[150px] sm:max-w-[200px]">
                        {(typingSessionsMap[chat.sessionId] || typingSessionsMap[chat.chatKey]) ? (
                          <span className="inline-flex items-center gap-1.5 font-bold text-purple-700 dark:text-purple-400">
                            <span>{t('lounge.messages.typing', { defaultValue: 'Yazıyor...' })}</span>
                            <span className="inline-flex items-center gap-0.5">
                              <span className="size-1 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce [animation-delay:-0.3s]" />
                              <span className="size-1 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce [animation-delay:-0.15s]" />
                              <span className="size-1 rounded-full bg-purple-600 dark:bg-purple-400 animate-bounce" />
                            </span>
                          </span>
                        ) : (
                          chat.lastMessage?.text ||
                          (typeof chat.lastMessage === 'string' ? chat.lastMessage : '') ||
                          (chat.lastMessage?.hasMedia ? (chat.lastMessage?.mediaType === 'audio' ? '🎤 Sesli Mesaj' : '📷 Fotoğraf') : '') ||
                          t('lounge.chats.chatStarted', { defaultValue: 'Sohbet başlatıldı' })
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right flex flex-col items-end">
                      <span className="text-[10px] text-muted block">
                        {chat.lastMessageAt
                          ? new Date(chat.lastMessageAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {chat.unreadCount > 0 && (
                          <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs animate-pulse">
                            {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                          </span>
                        )}
                        <span
                          className={`text-[9px] ${
                            isOnline
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-muted'
                          }`}
                        >
                          {isOnline ? t('lounge.chats.online', { defaultValue: 'Çevrimiçi' }) : t('lounge.chats.offline', { defaultValue: 'Çevrimdışı' })}
                        </span>
                      </div>
                    </div>

                    {/* 3 Nokta ⋮ Menüsü (Sohbeti Sil veya Kullanıcıyı Engelle) */}
                    <div className="relative" data-dropdown-container>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          const mKey = `chat_item_${chat.chatKey || chat.sessionId || chat.partner?.anonymousId}`
                          setActiveMenuId(activeMenuId === mKey ? null : mKey)
                        }}
                        className="text-muted hover:text-text p-1.5 rounded hover:bg-secondary transition-colors"
                        title={t('lounge.chats.actions', { defaultValue: 'İşlemler' })}
                      >
                        <svg className="size-3.5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                        </svg>
                      </button>

                      {activeMenuId === `chat_item_${chat.chatKey || chat.sessionId || chat.partner?.anonymousId}` && (
                        <div
                          className="absolute right-0 top-full mt-1 z-30 w-40 rounded-md bg-card border border-border shadow-lg py-1 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuId(null)
                              handleDeleteDirectChat(chat.chatKey || chat.sessionId)
                            }}
                            className="w-full text-left px-3 py-1.5 text-text hover:bg-secondary flex items-center gap-2 transition-colors"
                          >
                            <span>🗑️</span>
                            <span>{t('lounge.chats.deleteChatTitle', { defaultValue: 'Sohbeti Sil' })}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              promptBlockUser(chat.partner?.anonymousId, chat.partner?.alias)
                            }
                            className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-secondary flex items-center gap-2 transition-colors font-semibold"
                          >
                            <span>🚫</span>
                            <span>{t('lounge.chats.block', { defaultValue: 'Engelle' })}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )
        ) : (
          /* Radar Users List */
          filteredRadarUsers.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              <p className="text-2xl mb-1">🛰️</p>
              <p>{t('lounge.radar.empty', { defaultValue: 'Şu an radarda eşleşen başka kullanıcı yok.' })}</p>
              <p className="text-[10px] opacity-75 mt-1">{t('lounge.radar.emptyDesc', { defaultValue: 'Arkadaşlarını davet et veya odalara katıl!' })}</p>
            </div>
          ) : (
            filteredRadarUsers.map((rUser) => {
              const avatar = getAvatarByKey(rUser.avatarKey)
              return (
                <div
                  key={rUser.anonymousId}
                  className="flex items-center justify-between p-2.5 rounded-md border border-border bg-card hover:bg-secondary/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="size-9 rounded-md flex items-center justify-center text-lg shadow-sm"
                      style={{ background: avatar.bgStyle }}
                    >
                      {avatar.emoji}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-text">
                          {rUser.alias}
                        </span>
                        {rUser.isBusy && (
                          <span className="text-[9px] text-amber-500 bg-secondary border border-border px-1 rounded-md">
                            {t('lounge.radar.busy', { defaultValue: 'Sohbette' })}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-muted">
                        {rUser.gender === 'female' ? t('lounge.genders.female', { defaultValue: 'Kadın 👩' }) : rUser.gender === 'male' ? t('lounge.genders.male', { defaultValue: 'Erkek 👨' }) : t('lounge.genders.unspecified', { defaultValue: 'Belirtilmedi' })} • {rUser.ageRange}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={rUser.isBusy}
                      onClick={() => handleRequestDirectChat(rUser)}
                      className="rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-semibold text-text hover:bg-secondary-hover active:scale-95 disabled:opacity-40 transition-all"
                    >
                      {t('lounge.radar.startChat', { defaultValue: 'Sohbet Başlat' })}
                    </button>

                    {/* Radar 3 Nokta ⋮ Menüsü (Engelle) */}
                    <div className="relative" data-dropdown-container>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          const mKey = `radar_item_${rUser.anonymousId}`
                          setActiveMenuId(activeMenuId === mKey ? null : mKey)
                        }}
                        className="text-muted hover:text-text p-1.5 rounded hover:bg-secondary transition-colors"
                        title={t('lounge.radar.actions', { defaultValue: 'İşlemler' })}
                      >
                        <svg className="size-3.5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
                        </svg>
                      </button>

                      {activeMenuId === `radar_item_${rUser.anonymousId}` && (
                        <div
                          className="absolute right-0 top-full mt-1 z-30 w-36 rounded-md bg-card border border-border shadow-lg py-1 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => promptBlockUser(rUser.anonymousId, rUser.alias)}
                            className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-secondary flex items-center gap-2 transition-colors font-semibold"
                          >
                            <span>🚫</span>
                            <span>{t('lounge.chats.block', { defaultValue: 'Engelle' })}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )
        )}
      </div>
    </div>
  )
}
