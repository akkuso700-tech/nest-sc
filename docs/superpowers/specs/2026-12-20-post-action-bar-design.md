# Post action bar redesign — design

Date: 2026-12-20 · Status: approved by user (option A, "Kapsül")

## Intent
The like / comment / save / share / views buttons under posts should look modern and be identical
everywhere they appear. Old copies are deleted, not left behind. Two UX fixes ride along:
guests get a login prompt instead of dead buttons (review item 1), and every action is at least
44×44 px (review item 3). Why: the homepage review found silent disabled buttons for guests and
small tap targets; the code has three copy-pasted button implementations and three icon sets.

## Goals
- One shared action-bar component and one icon set used by every surface:
  feed post card, Loop video rail (mobile overlay + desktop side rail), post detail modal
  (3 bars), quick comments panel (2 bars), story viewer (like + share).
- Look (option A): each of like / comment / share is a soft rounded pill (icon + count);
  save sits on the right as an icon button; view count is quiet metadata next to it
  (clickable to insights for the owner). Liked heart is red (rose) with a short pop animation,
  disabled under `prefers-reduced-motion`. Counts abbreviated (1,2B / 1.2K) via Intl compact.
- Loop / story: same icons, vertical, in translucent round buttons readable over video.
- Guests: like / save (and other auth-only actions) stay enabled; tapping opens a login sheet
  ("Beğenmek için giriş yap") with Giriş Yap / Üye Ol, passing `state.from` so login returns
  to the same page. Works on all surfaces.
- Optimistic like / save: count and state flip immediately, revert with an error toast on failure.
- All action controls ≥ 44×44 px, keyboard reachable, with `aria-label` and `aria-pressed`.

## Non-goals
- Homepage items 2, 4–15 from the review (handled later).
- Icons outside the action bar (insights modal, likes modal, messages, sidebar).
- Backend changes.

## Anti-goals
- Any surface left on the old buttons or old icons.
- A guest tap that does nothing.
- Layout shift when counts change or when the bar loads.

## Constraints
- React 19 + Tailwind 4 with the project's tokens (`bg-secondary`, `text-text`, `text-muted`,
  `bg-primary`, …). Login page already honours `location.state.from`.
- i18n in tr / en / de / es.

## Approaches considered
- A · Kapsül (pills with counts) — **picked**: counts stay next to the icon, pills naturally
  reach 44 px, modern (Threads/Bluesky-like).
- B · Bare icon row with a counts line underneath — cleanest, but moves counts away from actions.
- C · One segmented capsule — distinctive, but heavier and harder to fit the AI / insights extras.

## Left to the builder
- Exact file names and prop API of the shared component; where the login sheet state lives
  (a small shared hook/provider so any surface can open it).
- Whether the post-detail AI-summary button joins the bar as an extra pill slot.
