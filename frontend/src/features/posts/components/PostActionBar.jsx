import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../store/AuthContext.jsx'
import { useLoginPrompt } from '../../../components/auth/LoginPromptProvider.jsx'
import { formatCompactCount } from '../actions/postActionModel.js'
import { BookmarkIcon, CommentIcon, EyeIcon, HeartIcon, ShareIcon } from '../PostCardIcons.jsx'

/**
 * Wraps an action handler so guests get the login sheet instead of a dead button,
 * and so turning a toggle on replays the "pop" animation.
 */
function useActionHandler({ onAction, requiresAuth = false, loginReason = 'default', active = false, pending = false }) {
  const { isAuthenticated } = useAuth()
  const { requestLogin } = useLoginPrompt()
  const [popCount, setPopCount] = useState(0)

  function handleClick(event) {
    // Busy buttons stay focusable (aria-disabled, not disabled) so keyboard focus is not dropped.
    if (pending) {
      return
    }
    if (requiresAuth && !isAuthenticated) {
      requestLogin(loginReason)
      return
    }
    if (!active) {
      setPopCount((count) => count + 1)
    }
    onAction?.(event)
  }

  return { handleClick, popKey: popCount }
}

function PopIcon({ popKey, animate, children }) {
  return (
    <span key={animate ? `pop-${popKey}` : 'still'} className={`inline-flex ${animate && popKey ? 'action-pop' : ''}`}>
      {children}
    </span>
  )
}

const PILL_BASE =
  'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full text-sm font-semibold tabular-nums transition-colors aria-disabled:cursor-progress'
const PILL_TONES = {
  idle: 'bg-secondary text-text hover:bg-secondary-hover',
  liked: 'bg-rose-500/12 text-rose-500 hover:bg-rose-500/18',
  accent: 'bg-primary/12 text-primary hover:bg-primary/18',
}

function ActionPill({
  icon,
  count,
  label,
  onAction,
  onCount,
  countLabel,
  active = false,
  tone = 'accent',
  pending = false,
  requiresAuth = false,
  loginReason,
  animateOnActivate = false,
  toggle = false,
}) {
  const { i18n } = useTranslation()
  const { handleClick, popKey } = useActionHandler({ onAction, requiresAuth, loginReason, active, pending })
  const countText = formatCompactCount(count, i18n.resolvedLanguage)
  const toneClass = active ? PILL_TONES[tone] : PILL_TONES.idle
  const iconNode = (
    <PopIcon popKey={popKey} animate={animateOnActivate && active}>
      {icon}
    </PopIcon>
  )

  const splitCount = Boolean(onCount && countText)

  // One root element whatever the count, so the like button keeps its identity (and keyboard
  // focus) when the count appears at the first like or goes away at the last unlike.
  return (
    <div className={`inline-flex items-center rounded-full transition-colors ${toneClass}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-disabled={pending || undefined}
        aria-label={label}
        aria-pressed={toggle ? active : undefined}
        title={label}
        className={`${PILL_BASE} ${splitCount ? 'pl-2.5 pr-0' : countText ? 'px-2.5' : 'px-0'}`}
      >
        {iconNode}
        {countText && !splitCount ? <span>{countText}</span> : null}
      </button>
      {splitCount ? (
        <button
          type="button"
          onClick={onCount}
          aria-label={`${countLabel}: ${countText}`}
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center pr-2 text-sm font-semibold tabular-nums hover:underline"
        >
          {countText}
        </button>
      ) : null}
    </div>
  )
}

/**
 * Horizontal action bar under a post: like / comment / share pills on the left,
 * view count and save on the right.
 */
export function PostActionBar({
  liked = false,
  saved = false,
  shared = false,
  counts = {},
  pending = {},
  onLike,
  onLikeCount,
  onComment,
  onSave,
  onShare,
  shareRef,
  shareMenu = null,
  extra = null,
  onViews,
  compact = false,
  showViews = true,
  className = '',
}) {
  const { t, i18n } = useTranslation()
  const { handleClick: handleSave } = useActionHandler({
    onAction: onSave,
    requiresAuth: true,
    loginReason: 'save',
    active: saved,
    pending: pending.save,
  })
  const iconClass = compact ? 'size-[18px]' : 'size-5'
  const viewsText = formatCompactCount(counts.views, i18n.resolvedLanguage) || '0'

  return (
    <div data-action-bar className={`flex items-center justify-between gap-2 ${className}`}>
      <div className="flex min-w-0 flex-nowrap items-center gap-1">
        <ActionPill
          icon={<HeartIcon filled={liked} className={iconClass} />}
          count={counts.likes}
          label={t('common.like')}
          countLabel={t('postActions.viewLikes')}
          onAction={onLike}
          onCount={onLikeCount}
          active={liked}
          tone="liked"
          pending={pending.like}
          requiresAuth
          loginReason="like"
          animateOnActivate
          toggle
        />
        <ActionPill
          icon={<CommentIcon className={iconClass} />}
          count={counts.comments}
          label={t('common.comment')}
          onAction={onComment}
          tone="none"
        />
        <div ref={shareRef} data-share-menu="true" className="relative">
          <ActionPill
            icon={<ShareIcon className={iconClass} />}
            count={counts.shares}
            label={t('common.share')}
            onAction={onShare}
            active={shared}
            pending={pending.share}
          />
          {shareMenu}
        </div>
      </div>

      <div className="flex shrink-0 items-center">
        {extra}
        {showViews ? (
          onViews ? (
            <button
              type="button"
              onClick={onViews}
              aria-label={`${t('insights.viewInsights', { defaultValue: 'İstatistikleri Gör' })}: ${viewsText}`}
              title={t('insights.viewInsights', { defaultValue: 'İstatistikleri Gör' })}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-1.5 text-xs font-semibold tabular-nums text-muted transition-colors hover:bg-secondary hover:text-primary"
            >
              <EyeIcon className="size-4" />
              <span>{viewsText}</span>
            </button>
          ) : (
            <span
              className="inline-flex min-h-11 items-center gap-1 px-1.5 text-xs font-semibold tabular-nums text-muted"
              aria-label={`${t('postDetail.viewCountLabel')}: ${viewsText}`}
              title={t('postDetail.viewCountLabel')}
            >
              <EyeIcon className="size-4" />
              <span aria-hidden="true">{viewsText}</span>
            </span>
          )
        ) : null}
        <button
          type="button"
          onClick={handleSave}
          aria-disabled={pending.save || undefined}
          aria-label={t('common.save')}
          aria-pressed={saved}
          title={t('common.save')}
          className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full transition-colors aria-disabled:cursor-progress ${
            saved ? 'text-primary hover:bg-primary/12' : 'text-text hover:bg-secondary'
          }`}
        >
          <BookmarkIcon filled={saved} className={iconClass} />
        </button>
      </div>
    </div>
  )
}

/** Ghost round icon button for secondary tools on the right side of the bar (e.g. AI summary). */
export function ActionIconButton({ icon, label, onClick, active = false, idleClassName = 'text-text hover:bg-secondary' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full transition-colors ${
        active ? 'bg-primary/12 text-primary' : idleClassName
      }`}
    >
      {icon}
    </button>
  )
}

const RAIL_BUTTON_SIZES = {
  overlay: 'size-11',
  side: 'size-12',
}
const RAIL_BUTTON_TONES = {
  overlay: 'bg-black/35 text-white backdrop-blur-sm hover:bg-black/50',
  side: 'border border-border bg-card/90 text-text shadow-lg backdrop-blur-md hover:bg-secondary',
}
const RAIL_COUNT_TONES = {
  overlay: 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]',
  side: 'text-text/90',
}

function RailButton({
  variant,
  icon,
  count,
  label,
  onAction,
  onCount,
  countLabel,
  active = false,
  activeClass = '',
  pending = false,
  requiresAuth = false,
  loginReason,
  animateOnActivate = false,
  showCount = true,
}) {
  const { i18n } = useTranslation()
  const { handleClick, popKey } = useActionHandler({ onAction, requiresAuth, loginReason, active, pending })
  const countText = formatCompactCount(count, i18n.resolvedLanguage)
  const countClass = `text-xs font-semibold leading-none tabular-nums ${RAIL_COUNT_TONES[variant]}`

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={handleClick}
        aria-disabled={pending || undefined}
        aria-label={label}
        aria-pressed={activeClass ? active : undefined}
        title={label}
        className={`grid ${RAIL_BUTTON_SIZES[variant]} cursor-pointer place-items-center rounded-full transition active:scale-95 aria-disabled:cursor-progress ${RAIL_BUTTON_TONES[variant]} ${
          active ? activeClass : ''
        }`}
      >
        <PopIcon popKey={popKey} animate={animateOnActivate && active}>
          {icon}
        </PopIcon>
      </button>
      {showCount ? (
        onCount && countText ? (
          <button
            type="button"
            onClick={onCount}
            aria-label={`${countLabel}: ${countText}`}
            className={`mt-0.5 inline-flex min-h-6 min-w-11 cursor-pointer items-center justify-center hover:underline ${countClass}`}
          >
            {countText}
          </button>
        ) : (
          <span className={`mt-1.5 inline-flex min-h-3 items-center justify-center ${countClass}`}>
            {countText}
          </span>
        )
      ) : null}
    </div>
  )
}

/**
 * Vertical action rail for Loop videos: `overlay` sits on the video (mobile),
 * `side` sits next to it (desktop). Rendered as siblings inside the caller's column.
 */
export function PostActionRail({
  variant = 'overlay',
  liked = false,
  saved = false,
  shared = false,
  counts = {},
  pending = {},
  onLike,
  onLikeCount,
  onComment,
  onSave,
  onShare,
  shareRef,
  shareMenu = null,
  more = null,
}) {
  const { t } = useTranslation()
  const iconClass = 'size-6'

  return (
    <>
      <RailButton
        variant={variant}
        icon={<HeartIcon filled={liked} className={iconClass} />}
        count={counts.likes}
        label={t('common.like')}
        countLabel={t('postActions.viewLikes')}
        onAction={onLike}
        onCount={onLikeCount}
        active={liked}
        activeClass="!text-rose-500"
        pending={pending.like}
        requiresAuth
        loginReason="like"
        animateOnActivate
      />
      <RailButton
        variant={variant}
        icon={<CommentIcon className={iconClass} />}
        count={counts.comments}
        label={t('common.comment')}
        onAction={onComment}
      />
      <RailButton
        variant={variant}
        icon={<BookmarkIcon filled={saved} className={iconClass} />}
        count={counts.saves}
        label={t('common.save')}
        onAction={onSave}
        active={saved}
        activeClass="!text-primary"
        pending={pending.save}
        requiresAuth
        loginReason="save"
      />
      <div ref={shareRef} data-share-menu="true" className="relative">
        <RailButton
          variant={variant}
          icon={<ShareIcon className={iconClass} />}
          count={counts.shares}
          label={t('common.share')}
          onAction={onShare}
          active={shared}
          activeClass="!text-primary"
          pending={pending.share}
        />
        {shareMenu}
      </div>
      {more}
    </>
  )
}

/** Small round button in the rail's style, for extra rail items such as "more". */
export function RailIconButton({ variant = 'overlay', icon, label, onClick, requiresAuth = false }) {
  const { handleClick } = useActionHandler({ onAction: onClick, requiresAuth, active: true })
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      title={label}
      className={`grid ${RAIL_BUTTON_SIZES[variant]} cursor-pointer place-items-center rounded-full transition active:scale-95 ${RAIL_BUTTON_TONES[variant]}`}
    >
      {icon}
    </button>
  )
}
