# Post Action Bar Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One modern "pill" action bar (like / comment / share pills, save + views on the right) and one vertical rail, used by every post surface, with a guest login sheet and ≥44 px targets; all old copies deleted.

**Architecture:** Pure helpers (count formatting, optimistic toggle) in a `.js` module tested with `node --test`. A `LoginPromptProvider` mounted in `main.jsx` exposes `useLoginPrompt()`. A single `PostActionBar.jsx` exports `PostActionBar` (horizontal) and `PostActionRail` (vertical); it reads `useAuth()` itself and calls `requestLogin()` for guests. `PostCardIcons.jsx` stays the only icon set; every surface migrates to these and its local copies are deleted.

**Tech Stack:** React 19, Tailwind 4 (project tokens), react-i18next (tr/en/de/es), node:test, Playwright (existing).

**Spec:** `docs/superpowers/specs/2026-12-20-post-action-bar-design.md`

## Global Constraints

- Every action control ≥ 44×44 px (`min-h-11 min-w-11`), real `<button>`, `aria-label` = existing i18n label (`common.like`, `common.comment`, `common.save`, `common.share`) so e2e selectors keep working; toggles carry `aria-pressed`.
- Liked = rose (`text-rose-500`, pill bg `bg-rose-500/12`); saved = `text-primary`. Pop animation disabled under `prefers-reduced-motion`.
- Counts: `Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 })`; locale map tr→tr-TR, en→en-US, de→de-DE, es→es-ES. A count of 0 renders no number (icon only) — builder's call, keeps pills quiet.
- Guest + auth-only action (like, save, loop "more") → `requestLogin(reason)`; never a disabled button. Comment and share stay open to guests.
- New i18n keys must exist in all four languages (`scripts/i18n-coverage.test.mjs`).
- No commits unless the user asks; pushing `main` is a production deploy.

## Review Focus

- Rapid double-tap on like → one request, final state consistent (pending guard). Test in Task 1 (`applyOptimisticToggle` is idempotent per call) + manual check Task 7.
- Like request fails → state and count revert, error toast shown. Test in Task 1 (`revert` path) and wiring in Task 4.
- Count 0 / undefined / negative after unlike from 0 → never shows "-1" or "NaN". Test in Task 1.
- Guest taps like on a Loop video overlay → login sheet opens above the video, video doesn't hijack the tap. Manual check Task 7.
- Keyboard: Tab reaches every pill, Enter/Space toggles, focus ring visible on dark card. Manual check Task 7.

---

### Task 1: Pure action helpers

**Files:**
- Create: `frontend/src/features/posts/actions/postActionModel.js`
- Test: `frontend/scripts/post-actions.test.mjs`

**Interfaces:**
- Produces: `formatCompactCount(value: number|undefined, lang: string) -> string` ('' for 0/invalid); `applyOptimisticToggle(post: object, kind: 'like'|'save') -> object` (flips `likedByViewer`/`savedByViewer`, adjusts `stats.likes`/`stats.saves` by ±1, never below 0, returns new object).

- [ ] **Step 1: Write the failing tests**

```js
test('formatCompactCount', () => {
  assert.equal(formatCompactCount(0, 'tr'), '')
  assert.equal(formatCompactCount(undefined, 'tr'), '')
  assert.equal(formatCompactCount(8, 'tr'), '8')
  assert.equal(formatCompactCount(12345, 'en'), '12.3K')
  assert.equal(formatCompactCount(12345, 'tr'), '12,3B')
})
test('applyOptimisticToggle like on/off', () => {
  const p = { likedByViewer: false, stats: { likes: 8 } }
  const on = applyOptimisticToggle(p, 'like')
  assert.deepEqual([on.likedByViewer, on.stats.likes], [true, 9])
  assert.deepEqual([p.likedByViewer, p.stats.likes], [false, 8]) // not mutated
  const off = applyOptimisticToggle(on, 'like')
  assert.deepEqual([off.likedByViewer, off.stats.likes], [false, 8])
})
test('applyOptimisticToggle never goes negative', () => {
  const p = applyOptimisticToggle({ savedByViewer: true, stats: {} }, 'save')
  assert.equal(p.stats.saves, 0)
})
```

- [ ] **Step 2:** `npm test` → FAIL (module not found)
- [ ] **Step 3:** Implement both functions.
- [ ] **Step 4:** `npm test` → all PASS

### Task 2: Guest login sheet

**Files:**
- Create: `frontend/src/components/auth/LoginPromptProvider.jsx`
- Modify: `frontend/src/main.jsx` (wrap inside `AuthProvider`, needs Router context → mount where `useLocation` is available; if `main.jsx` is outside the router, mount in `App.jsx` around `<Routes>`)
- Modify: `frontend/src/i18n/{tr,en,de,es}.js` — add `loginPrompt.{title.like,title.save,title.default,body,login,signup,close}`

**Interfaces:**
- Produces: `LoginPromptProvider({ children })`; `useLoginPrompt() -> { requestLogin(reason?: 'like'|'save'|'default') }` (no-op-safe default if provider missing).

- [ ] **Step 1:** Add i18n keys (tr: title.like "Beğenmek için giriş yap", title.save "Kaydetmek için giriş yap", title.default "Devam etmek için giriş yap", body "Nest'te beğen, kaydet ve sohbetlere katıl.", login "Giriş yap", signup "Üye ol", close "Kapat"); `npm test` → i18n coverage PASS.
- [ ] **Step 2:** Implement the provider: bottom sheet on mobile, centred card on ≥sm, built on `DialogPanel` (focus trap, Escape). Buttons are `Link`s to `/${lang}/login` and `/${lang}/signup` with `state={{ from: location.pathname + location.search }}`; lang from the first path segment.
- [ ] **Step 3:** `npm run lint && npm run build` → clean.

### Task 3: Shared bar and rail, delete old buttons

**Files:**
- Create: `frontend/src/features/posts/components/PostActionBar.jsx`
- Delete: `frontend/src/features/posts/components/PostCardButtons.jsx`, `frontend/src/features/posts/components/PostCardActions.jsx`
- Modify: `frontend/src/index.css` — add `@keyframes action-pop` + `.action-pop` class wrapped in `@media (prefers-reduced-motion: no-preference)`

**Interfaces:**
- Consumes: Task 1 `formatCompactCount`; Task 2 `useLoginPrompt`; `useAuth` from `store/AuthContext.jsx`; icons from `PostCardIcons.jsx`.
- Produces:
  - `PostActionBar({ liked, saved, shared, counts: {likes, comments, saves, shares, views}, pending: {like?, save?, share?}, onLike, onLikeCount?, onComment, onSave, onShare, shareRef?, shareMenu?: ReactNode, extra?: ReactNode, onViews?: () => void, compact?: boolean, className? })` — left: like/comment/share pills (+ `extra` slot); right: views meta (button when `onViews`) + save icon button. `compact` shrinks icon to 18 px but keeps 44 px targets.
  - `PostActionRail({ variant: 'overlay'|'side', liked, saved, shared, counts, pending, onLike, onLikeCount?, onComment, onSave, onShare, shareRef?, shareMenu?, more?: ReactNode })` — vertical round translucent buttons (`bg-black/35 text-white backdrop-blur` for overlay, `bg-card/90 border-border` for side), count label under each.
  - Internal `ActionPill` reads `useAuth().isAuthenticated`; for `requiresAuth` actions a guest click calls `requestLogin('like'|'save')` instead of the handler.

- [ ] **Step 1:** Implement both components; likes count is a separate 44 px button when `onLikeCount` and likes > 0.
- [ ] **Step 2:** `npm run lint` → fails only on now-missing imports in `PostCard.jsx` (fixed in Task 4).

### Task 4: Feed card and Loop rail

**Files:**
- Modify: `frontend/src/features/posts/PostCard.jsx` — replace `<PostCardActions …>` (≈L2566) with `PostActionBar` (`onViews` when `canViewInsights`), replace `renderLoopActionButtons` buttons (≈L2006–2065) with `PostActionRail` (keep avatar/follow and options menu as `more`), remove `formatViewCount` if unused, remove imports of deleted files.
- `runPostAction(kind, action)`: for like/save apply `applyOptimisticToggle` to `localPost` first, call API, set server post on success, on failure restore previous `localPost` and `setToast({ tone: 'error', message: t('common.actionFailed', …) })` (add key to all 4 languages if missing). Guest early-return stays as a guard.

- [ ] **Step 1:** Wire it; `npm run lint && npm run typecheck && npm test` → clean.
- [ ] **Step 2:** `npm run build` → passes perf budget.

### Task 5: Post detail modal and quick comments panel

**Files:**
- Modify: `frontend/src/features/posts/PostDetailModal.jsx` — delete local `InlineActionButton` (≈L317) and local `HeartIcon/CommentIcon/BookmarkIcon/ShareIcon/EyeIcon` (≈L83–160), import from `PostCardIcons.jsx`; replace the 3 bars (≈L1269, L1461, L1647) with `PostActionBar` (`compact` for the mobile header bar; AI summary pill via `extra`); same optimistic `runPostAction` as Task 4.
- Modify: `frontend/src/features/posts/QuickCommentsPanel.jsx` — delete local `InlineActionButton` (≈L25); replace both bars (≈L566, L724) with `PostActionBar`; the desktop bar's inline share menu becomes the `shareMenu` slot unchanged.

- [ ] **Step 1:** Wire both; `rg "InlineActionButton|LoopVerticalActionButton" src` → no matches.
- [ ] **Step 2:** `npm run lint && npm run typecheck && npm test && npm run build` → clean.

### Task 6: Story viewer

**Files:**
- Modify: `frontend/src/features/stories/StoryViewerModal.jsx` — delete local `HeartIcon`/`ShareIcon` (≈L27, L75), import from `PostCardIcons.jsx` (size `size-6`); like/share buttons get 44 px, rose liked state, `aria-pressed`; guest like → `requestLogin('like')`.

- [ ] **Step 1:** Wire it; lint + build clean.

### Task 7: Verify in the browser

- [ ] **Step 1:** `npm run dev`, open `/tr` as guest at 1440×900 and 375×812: bar matches option A; tap like/save → login sheet; login returns to the same URL.
- [ ] **Step 2:** Logged in: like toggles red with pop, count updates instantly; double-tap rapidly → consistent; Loop page overlay + side rail; post detail (desktop + mobile comments header); quick comments panel; story viewer.
- [ ] **Step 3:** Keyboard pass (Tab/Enter/Space, visible focus) and measure targets via JS (`getBoundingClientRect` ≥ 44).
- [ ] **Step 4:** `npx playwright test e2e/home.local.spec.js e2e/postDetail.local.spec.js e2e/loop.local.spec.js` if the local backend is available; otherwise report it as not run.
