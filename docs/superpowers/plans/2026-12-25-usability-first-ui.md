# Usability-first UI Implementation Plan

**Goal:** Build `docs/superpowers/specs/2026-12-25-usability-first-ui-design.md`.

**Architecture:** A shared `PlayerShell` (portal, pinned header/footer) hosts the
Rosary and novena players. Pure logic (prayer mode, novena days, return path)
lives in small modules tested with `node --test`.

## Global constraints
- No new dependencies and no database changes. All new copy in English and Malayalam.
- Touch targets at least 44px, no text under 13px, control borders at least 3:1.

## Review focus
- Old novena progress (a bare number) still opens on the right day.
- Return path never leaves the app (`//evil.com`, `/\evil`).
- Browser without speech recognition: voice is unavailable, tap still works.
- Leader reconnects mid-decade: the bead position is kept.
- 360px-wide phone in Malayalam: menu labels do not collide.

## Tasks
- [x] 1. `lib/returnTo.ts`, `novena/progress.ts`, `rosary/mode.ts` with tests in `tests/`.
- [x] 2. Theme tokens and UI components; `ui/dialog.tsx`, `BackLink.tsx`; `<html lang>`.
- [x] 3. `PlayerShell`, `RosaryPlayer`, `NovenaPlayer`, `PrayPage`, mode picker.
- [x] 4. Live room: confirm end, reconnect, keep position. Guided audio, ended state.
- [x] 5. Login, signup, join, schedule, privacy, install prompt in Malayalam; invite return.
- [x] 6. Back links, tappable group sessions, Home button hierarchy, menu labels.
- [x] 7. Verify: types, lint, tests, build, and phone-size run in both languages with a fake backend.
