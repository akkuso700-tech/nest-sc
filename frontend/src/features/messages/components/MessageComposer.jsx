import { useTranslation } from 'react-i18next'
import { CloseIcon, MicrophoneIcon, PhotoIcon, PlusIcon, ReplyIcon, SendIcon, TrashIcon, VideoIcon } from '../../../pages/MessagesPageIcons.jsx'
import { formatVoiceDuration } from '../../../hooks/useVoiceRecorder.js'
import { getFullName } from '../../../utils/social.js'

// Moved out of MessagesPage unchanged; every value it needs comes in as a prop.
export default function MessageComposer({
  activePeer,
  cancelVoiceRecording,
  composerRef,
  handleCancelReply,
  handleDraftChange,
  handleMessageKeyDown,
  handleSelectImages,
  handleSelectVideo,
  handleSendMessage,
  imageInputRef,
  isMobileViewport,
  isOptimizingMedia,
  isRecordingVoice,
  isSending,
  messageDraft,
  messageFiles,
  messagePreviews,
  mobileComposerStyle,
  recordingDuration,
  removePreview,
  replyingToMessage,
  scrollMessagesToBottom,
  sendError,
  setShowAttachmentMenu,
  showAttachmentMenu,
  startVoiceRecording,
  stopVoiceRecording,
  textareaRef,
  uploadProgress,
  user,
  videoInputRef,
}) {
  const { t } = useTranslation()

  return (
    <div
      ref={composerRef}
      className={`border-t border-border bg-card px-4 ${
        isMobileViewport
          ? 'fixed inset-x-0 z-20 py-[7px]'
          : 'py-2 md:sticky md:bottom-0'
      }`}
      style={mobileComposerStyle}
    >
      {replyingToMessage ? (
        <div className={`${isMobileViewport ? 'mx-1 mb-2 mt-1' : 'mb-2'} flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="text-primary font-semibold shrink-0">
              <ReplyIcon className="size-4" />
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-text truncate block">
                {t('messages.replyingTo', {
                  name:
                    (replyingToMessage.sender === user?.id || replyingToMessage.sender?._id === user?.id)
                      ? t('common.you', { defaultValue: 'Siz' })
                      : getFullName(activePeer),
                })}
              </span>
              <p className="truncate text-muted text-[11px]">
                {replyingToMessage.text || (replyingToMessage.media?.length ? `[${t('messages.mediaPreview')}]` : '')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelReply}
            className="grid size-6 place-items-center rounded-full text-muted transition hover:bg-secondary hover:text-text shrink-0"
            aria-label={t('messages.cancelReply')}
            title={t('messages.cancelReply')}
          >
            <CloseIcon />
          </button>
        </div>
      ) : null}

      {sendError ? (
        <div className={`${isMobileViewport ? 'mx-1 mb-2 mt-2' : 'mb-3'} rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/30`}>
          {sendError}
        </div>
      ) : null}
      {isOptimizingMedia ? (
        <div className={`${isMobileViewport ? 'mx-1 mb-2 mt-2' : 'mb-3'} rounded-2xl border border-border bg-secondary px-4 py-2 text-xs text-muted`}>
          {t('messages.optimizingMedia')}
        </div>
      ) : null}

      {isSending && messageFiles.length > 0 ? (
        <div className={`${isMobileViewport ? 'mx-1 mb-2 mt-2' : 'mb-3'} rounded-2xl border border-border bg-secondary p-3 shadow-sm transition-all duration-300`}>
          <div className="flex items-center justify-between text-xs font-medium text-text mb-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-block size-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <span>{t('messages.uploadingMedia', { defaultValue: 'Medyalar yükleniyor...' })}</span>
            </div>
            <span className="font-semibold text-primary">%{uploadProgress}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-primary transition-all duration-200 ease-out"
              style={{ width: `${Math.max(4, uploadProgress)}%` }}
            />
          </div>
        </div>
      ) : null}

      {messagePreviews.length ? (
        <div className={`${isMobileViewport ? 'absolute bottom-[calc(100%+8px)] left-2 right-2 z-10 flex overflow-x-auto rounded-[18px] border border-border bg-[rgb(var(--rgb-card)/0.96)] px-2 py-2 shadow-lg backdrop-blur' : 'mb-3 flex flex-wrap gap-2'}`}>
          {messagePreviews.map((item) => (
            <div
              key={item.id}
              className="relative h-16 w-16 overflow-hidden rounded-[16px] border border-border bg-secondary"
            >
              {item.type === 'video' ? (
                <video
                  src={item.url}
                  className="h-full w-full object-cover"
                  muted
                  playsInline
                />
              ) : (
                <img
                  src={item.url}
                  alt={item.name}
                  className="h-full w-full object-cover"
                />
              )}
              {isSending ? (
                <div className="absolute inset-0 grid place-items-center bg-black/40 backdrop-blur-[1px]">
                  <span className="text-[11px] font-bold text-white">%{uploadProgress}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => removePreview(item.id)}
                  className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/72 text-white transition hover:bg-black/85"
                  aria-label={t('messages.removeMedia')}
                  title={t('messages.removeMedia')}
                >
                  <CloseIcon />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className={`rounded-lg border border-border bg-secondary shadow-sm transition mb-2 focus-within:border-border-strong focus-within:bg-card ${isMobileViewport ? 'min-h-[46px] px-3 py-0' : 'px-3 py-0'}`}>
        <div className="flex min-h-[42px] items-end gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleSelectImages}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            onChange={handleSelectVideo}
            className="hidden"
          />

          <div className="relative flex items-center gap-1 pb-1" data-attachment-menu-shell="true">
            <button
              type="button"
              onClick={() => setShowAttachmentMenu((current) => !current)}
              disabled={!activePeer || isSending || isOptimizingMedia || isRecordingVoice}
              className={`grid place-items-center rounded-full text-muted transition hover:bg-secondary-hover hover:text-text disabled:cursor-not-allowed disabled:opacity-40 ${
                isMobileViewport ? 'size-8' : 'size-11'
              }`}
              aria-label={t('messages.addMedia')}
              title={t('messages.addMedia')}
            >
              <PlusIcon />
            </button>

            {showAttachmentMenu ? (
              <div className="absolute bottom-[calc(100%+10px)] left-0 z-20 w-[180px] overflow-hidden rounded-[20px] border border-border bg-card py-2 shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachmentMenu(false)
                    imageInputRef.current?.click()
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                >
                  <PhotoIcon />
                  <span>{t('messages.photo')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachmentMenu(false)
                    videoInputRef.current?.click()
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                >
                  <VideoIcon />
                  <span>{t('messages.video')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAttachmentMenu(false)
                    startVoiceRecording()
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-text transition hover:bg-secondary"
                >
                  <MicrophoneIcon />
                  <span>{t('messages.voiceMessage', { defaultValue: 'Sesli mesaj' })}</span>
                </button>
              </div>
            ) : null}
          </div>

          {isRecordingVoice ? (
            <div className="flex flex-1 items-center justify-between gap-2 py-1.5 min-h-[42px] px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex size-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full size-3 bg-rose-500" />
                </span>
                <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">
                  {formatVoiceDuration(recordingDuration)}
                </span>
                <div className="flex items-center gap-1">
                  <span className="h-2 w-0.5 rounded-full bg-rose-500/60 animate-pulse" />
                  <span className="h-4 w-0.5 rounded-full bg-rose-500 animate-pulse [animation-delay:-0.2s]" />
                  <span className="h-3 w-0.5 rounded-full bg-rose-500/80 animate-pulse [animation-delay:-0.4s]" />
                  <span className="h-5 w-0.5 rounded-full bg-rose-500 animate-pulse" />
                  <span className="h-2.5 w-0.5 rounded-full bg-rose-500/70 animate-pulse [animation-delay:-0.1s]" />
                </div>
                <span className="text-xs text-muted truncate hidden sm:inline">
                  {t('messages.recordingVoice', { defaultValue: 'Ses kaydediliyor...' })}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  title={t('messages.cancelRecording', { defaultValue: 'İptal' })}
                >
                  <TrashIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t('messages.cancelRecording', { defaultValue: 'İptal' })}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stopVoiceRecording(true)}
                  className="grid size-8 place-items-center rounded-full bg-primary text-inverse shadow-md shadow-primary/25 hover:bg-primary-hover active:scale-95 transition cursor-pointer"
                  title={t('messages.sendVoice', { defaultValue: 'Gönder' })}
                >
                  <SendIcon className="size-4" />
                </button>
              </div>
            </div>
          ) : (
            <>
              <textarea
                ref={textareaRef}
                rows={1}
                value={messageDraft}
                onChange={handleDraftChange}
                onKeyDown={handleMessageKeyDown}
                onFocus={() => {
                  if (isMobileViewport) {
                    if (window.scrollY !== 0) {
                      window.scrollTo(0, 0)
                    }
                    setTimeout(() => {
                      scrollMessagesToBottom()
                    }, 120)
                  }
                }}
                disabled={!activePeer || isOptimizingMedia}
                placeholder={t('messages.placeholder')}
                className={`max-h-[140px] flex-1 resize-none overflow-y-auto bg-transparent px-2 leading-6 text-text outline-none placeholder:text-muted disabled:cursor-not-allowed ${
                  isMobileViewport ? 'min-h-[24px] py-[10px] text-[16px]' : 'min-h-[44px] py-2 text-sm'
                }`}
              />

              {!messageDraft.trim() && !messageFiles.length ? (
                <button
                  type="button"
                  onClick={startVoiceRecording}
                  disabled={!activePeer || isSending || isOptimizingMedia}
                  className={`grid place-items-center rounded-full transition-all duration-200 bg-secondary text-text hover:bg-primary hover:text-inverse cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                    isMobileViewport ? 'size-9 mb-1' : 'size-10 mb-1'
                  }`}
                  aria-label={t('messages.recordVoice', { defaultValue: 'Sesli mesaj kaydet' })}
                  title={t('messages.recordVoice', { defaultValue: 'Sesli mesaj kaydet' })}
                >
                  <MicrophoneIcon className={isMobileViewport ? 'size-4.5' : 'size-5'} />
                </button>
              ) : (
                <button
                  type="button"
                  onPointerDown={(event) => {
                    if (isMobileViewport) {
                      event.preventDefault()
                    }
                  }}
                  onMouseDown={(event) => {
                    if (isMobileViewport) {
                      event.preventDefault()
                    }
                  }}
                  onTouchStart={(event) => {
                    if (isMobileViewport) {
                      event.preventDefault()
                    }
                  }}
                  onClick={handleSendMessage}
                  disabled={
                    !activePeer ||
                    isSending ||
                    isOptimizingMedia ||
                    (!messageDraft.trim() && !messageFiles.length)
                  }
                  className={`grid place-items-center rounded-full transition-all duration-200 ${
                    !activePeer ||
                    isSending ||
                    isOptimizingMedia ||
                    (!messageDraft.trim() && !messageFiles.length)
                      ? 'cursor-not-allowed bg-secondary-hover text-soft opacity-60'
                      : 'bg-primary text-inverse shadow-md shadow-primary/25 hover:scale-105 active:scale-95 hover:bg-primary-hover'
                  } ${isMobileViewport ? 'size-9 mb-1' : 'size-10 mb-1'}`}
                  aria-label={t('messages.sendMessage')}
                  title={t('messages.sendMessage')}
                >
                  <SendIcon className={isMobileViewport ? 'size-4.5' : 'size-5'} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

    </div>
  )
}
