import { useTranslation } from 'react-i18next'
import { CloseIcon, MicrophoneIcon, PhotoIcon, SendIcon, TrashIcon } from '../../../pages/MessagesPageIcons.jsx'

// Moved out of AnonymousLoungePage unchanged; every value it needs comes in as a prop.
export default function LoungeComposer({
  activeDirectSession,
  cancelVoiceRecording,
  chatInputRef,
  clearSelectedImage,
  handleImageSelect,
  handleMessageInputChange,
  handleSendDirectMessage,
  handleSendRoomMessage,
  imageInputRef,
  isAuthenticated,
  isRecordingVoice,
  isUploadingMedia,
  messageInput,
  recordingDuration,
  selectedImage,
  selectedImagePreview,
  selectedRoom,
  setGateActionLabel,
  setGateModalOpen,
  setMessageInput,
  startVoiceRecording,
  stopVoiceRecordingAndSend,
  uploadedMediaItem,
}) {
  const { t } = useTranslation()

  return (
    <div className="p-2.5 sm:p-3 border-t border-border bg-secondary/30 rounded-b-none sm:rounded-b-md shrink-0">
      {/* Hidden file input for image upload */}
      <input
        type="file"
        ref={imageInputRef}
        accept="image/*"
        onChange={handleImageSelect}
        className="hidden"
      />

      {/* Selected Image Preview Thumbnail */}
      {selectedImagePreview && (
        <div className="mb-2 relative inline-block">
          <div className="relative rounded-lg overflow-hidden border border-border bg-card shadow-sm w-20 h-20 group">
            <img
              src={selectedImagePreview}
              alt="Önizleme"
              className="w-full h-full object-cover"
            />

            {/* Processing overlay with animated spinner */}
            {isUploadingMedia && (
              <div className="absolute inset-0 bg-black/65 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span className="text-[9px] text-white font-semibold">İşleniyor...</span>
              </div>
            )}

            {/* Ready badge when upload succeeds */}
            {!isUploadingMedia && uploadedMediaItem && (
              <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[9px] font-bold shadow-xs flex items-center gap-0.5">
                <span>✓</span>
                <span>Hazır</span>
              </div>
            )}

            {/* Remove button */}
            <button
              type="button"
              onClick={clearSelectedImage}
              disabled={isUploadingMedia}
              className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-black transition-colors disabled:opacity-40"
              title="Görseli kaldır"
            >
              <CloseIcon className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Live Voice Recording Bar */}
      {isRecordingVoice ? (
        <div className="flex items-center justify-between gap-3 bg-card border border-destructive/30 rounded-xl px-4 py-2 text-sm shadow-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-destructive animate-ping" />
            <span className="font-bold text-destructive font-mono">
              {Math.floor(recordingDuration / 60)}:{(recordingDuration % 60).toString().padStart(2, '0')}
            </span>
            <span className="text-xs text-muted">Ses kaydediliyor...</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelVoiceRecording}
              className="p-2 rounded-full text-muted hover:text-destructive hover:bg-destructive/10 transition-colors"
              title="İptal et"
            >
              <TrashIcon className="size-4" />
            </button>
            <button
              type="button"
              onClick={stopVoiceRecordingAndSend}
              disabled={isUploadingMedia}
              className="p-2 rounded-full bg-primary text-white hover:bg-primary-hover shadow active:scale-95 transition-all"
              title="Gönder"
            >
              <SendIcon className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={activeDirectSession ? handleSendDirectMessage : handleSendRoomMessage}
          className="flex items-center gap-1.5 sm:gap-2"
        >
          {/* Photo Attachment Button */}
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                setGateActionLabel('Görsel göndermek için giriş yapın')
                setGateModalOpen(true)
                return
              }
              imageInputRef.current?.click()
            }}
            disabled={isUploadingMedia}
            className="p-2 sm:p-2.5 rounded-lg text-muted hover:text-primary hover:bg-secondary active:scale-95 transition-all shrink-0"
            title="Görsel ekle"
          >
            <PhotoIcon className="size-5" />
          </button>

          {/* Input field */}
          <input
            ref={chatInputRef}
            type="text"
            value={messageInput}
            onChange={activeDirectSession ? handleMessageInputChange : (e) => setMessageInput(e.target.value)}
            placeholder={
              isAuthenticated
                ? activeDirectSession
                  ? t('lounge.messages.inputPlaceholderDirect', {
                      alias: activeDirectSession.partner?.alias,
                      defaultValue: `${activeDirectSession.partner?.alias} kullanıcısına mesaj gönder...`,
                    })
                  : t('lounge.messages.inputPlaceholderRoom', {
                      roomName: selectedRoom?.name || 'Odaya',
                      defaultValue: `${selectedRoom?.name || 'Odaya'} anonim mesaj yaz...`,
                    })
                : t('lounge.messages.inputPlaceholderGuest', {
                    defaultValue: 'Mesaj yazmak için giriş yapın...',
                  })
            }
            className="flex-1 rounded-md border border-border bg-card px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
          />

          {/* If input is empty and no image selected, show Mic button */}
          {!messageInput.trim() && !selectedImage && !uploadedMediaItem ? (
            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  setGateActionLabel('Sesli mesaj göndermek için giriş yapın')
                  setGateModalOpen(true)
                  return
                }
                startVoiceRecording()
              }}
              className="p-2 sm:p-2.5 rounded-lg text-muted hover:text-primary hover:bg-secondary active:scale-95 transition-all shrink-0"
              title="Sesli mesaj kaydet"
            >
              <MicrophoneIcon className="size-5" />
            </button>
          ) : (
            /* Mobile: Send button is icon-only. Desktop: Send button has icon + text */
            <button
              type="submit"
              onMouseDown={(e) => e.preventDefault()}
              onTouchStart={() => {
                // Mobilde butona dokunulduğunda klavyenin kapanmaması için input odağını canlı tut
                chatInputRef.current?.focus()
              }}
              disabled={
                isUploadingMedia ||
                (!messageInput.trim() && !uploadedMediaItem)
              }
              className="rounded-full sm:rounded-md bg-primary p-2.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-bold !text-white shadow hover:bg-primary-hover active:scale-95 disabled:opacity-40 transition-all flex items-center justify-center gap-1.5 shrink-0"
              title={
                isUploadingMedia
                  ? 'Görsel işleniyor...'
                  : t('lounge.messages.send', { defaultValue: 'Gönder' })
              }
            >
              {isUploadingMedia ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <SendIcon className="size-4" />
              )}
              <span className="hidden sm:inline-block">
                {isUploadingMedia
                  ? 'İşleniyor...'
                  : t('lounge.messages.send', { defaultValue: 'Gönder' })}
              </span>
            </button>
          )}
        </form>
      )}
    </div>
  )
}
