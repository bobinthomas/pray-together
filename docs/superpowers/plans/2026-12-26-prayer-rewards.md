# Prayer Rewards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each person a private, account-saved garden: a rose per finished Rosary, a candle per novena day, a weekly rhythm and milestones.

**Architecture:** Finished prayers become `PrayerEntry` rows. Pure rules and the per-account waiting list live in `rewards/log.ts`; `rewards/api.ts` talks to Supabase; `RewardsProvider` joins them and is the only thing screens use. Totals and milestones are always computed from the entries, never stored.

**Tech Stack:** React 19, TypeScript 6, Tailwind 4, Supabase, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-26-prayer-rewards-design.md`

## Global Constraints

- Work on branch `prayer-garden`, created from `usability-first-ui`. Stage files by name; never add the `._*` files, `.specstory/`, `.cursorindexingignore` or the `.docx`.
- No new dependencies. Never run a migration against the live database: the owner does that.
- All new copy in English and Malayalam, in each file's `UI = { en, ml }` object with `useLang()`.
- Touch targets at least 44px, no text under 13px, no overflow at 360px in Malayalam. Put `leading-*` after text-size classes.
- `rewards/log.ts` has no `@/` imports, so `node --test` can load it.
- Minimum time for a Rosary: 5 minutes. Weeks start on Sunday. Milestones: first Rosary, all four sets, first finished novena, 10, 50 and 150 Rosaries.
- No points, rankings, guilt messages or "0 days". Malayalam milestones show the Bible reference only.
- A reward must never delay or break the finish screen, including when the table does not exist.

## Review Focus

1. Rosary stopped and continued after a reload: still earns a rose, using the original start time (Task 3).
2. Two accounts on one phone, one with unsent prayers: neither sees nor sends the other's (Tasks 1 and 2).
3. More than 1,000 saved prayers: totals stay correct (Task 2).
4. Garden turned off: nothing is recorded, but history can still be deleted (Tasks 2 and 5).
5. Prayer finished offline near midnight, sent the next day: keeps the day it was prayed (Task 1).

## Found while planning

`updateNotificationPrefs`, `subscribeToPush` and `unsubscribeFromPush` upsert by `user_id` without `onConflict`. Supabase then matches on `id`, so for an existing row the write should fail on the unique `user_id`. Every account gets a row at signup, so the current Profile switches probably do not save. The garden switch uses the same row, so Task 2 fixes all three.

---

### Task 1: Rules and waiting list

**Files:** Create `src/features/rewards/log.ts`, `tests/rewards.test.ts`. Modify `package.json` (`"test": "node --test tests/logic.test.ts tests/rewards.test.ts"`).

**Interfaces, produces:**

```ts
export interface PrayerEntry {
  kind: 'rosary' | 'novena_day'
  mystery_set: string | null
  novena_id: string | null
  novena_day: number | null
  prayed_on: string // local YYYY-MM-DD
  dedupe_key: string
}
export type MilestoneId = 'firstRosary' | 'fourSets' | 'firstNovena' | 'rosary10' | 'rosary50' | 'rosary150'
export interface Milestone { id: MilestoneId; reachedOn: string | null }

export function rosaryEntry(source: { runId: string } | { room: string }, mysterySet: string, day: string): PrayerEntry
export function novenaEntry(novenaId: string, novenaDay: number, day: string): PrayerEntry
export function prayedLongEnough(startedAt: number | null, now?: number): boolean // null = saved before this update
export function weekDays(entries: PrayerEntry[], today: string): boolean[] // 7 items, Sunday first
export function byMonth(entries: PrayerEntry[]): { month: string; roses: number; candles: number }[] // 'YYYY-MM', newest first
export function milestones(entries: PrayerEntry[]): Milestone[] // always all six, in MilestoneId order
export function newMilestone(before: PrayerEntry[], after: PrayerEntry[]): MilestoneId | null // last one if several
export function mergeEntries(saved: PrayerEntry[], waiting: PrayerEntry[]): PrayerEntry[] // unique by dedupe_key
export function readWaiting(userId: string): PrayerEntry[] // drops malformed items
export function addWaiting(userId: string, entry: PrayerEntry): void // no duplicates
export function removeWaiting(userId: string, dedupeKey: string): void
export function clearWaiting(userId: string): void
export function readEnabled(userId: string): boolean // default true
export function saveEnabled(userId: string, on: boolean): void
```

Keys: `solo:<runId>`, `live:<room>:<set>`, `novena:<id>:<day>:<date>`. Storage: `prayer-waiting-<userId>`, `garden-enabled-<userId>`. Storage failures are swallowed, as in `novena/progress.ts`. A finished novena is an entry with `novena_day` 9.

- [ ] **Step 1: Write the failing tests** (reuse the `localStorage` stub and `beforeEach` from `tests/logic.test.ts`)

```ts
const R = (n: number, set = 'joyful', day = '2026-12-20') => rosaryEntry({ runId: `r${n}` }, set, day)

test('dedupe keys', () => {
  assert.equal(R(1).dedupe_key, 'solo:r1')
  assert.equal(rosaryEntry({ room: 'session-a' }, 'joyful', '2026-12-20').dedupe_key, 'live:session-a:joyful')
  assert.equal(novenaEntry('stJude', 3, '2026-12-20').dedupe_key, 'novena:stJude:3:2026-12-20')
})
test('five minute rule', () => {
  assert.equal(prayedLongEnough(0, 299_999), false)
  assert.equal(prayedLongEnough(0, 300_000), true)
  assert.equal(prayedLongEnough(null, 1), true)
})
test('week starts on Sunday', () => {
  // 2026-12-26 is a Saturday; 2026-12-19 belongs to the week before.
  const entries = [R(1, 'joyful', '2026-12-19'), R(2, 'joyful', '2026-12-20'), R(3, 'joyful', '2026-12-26')]
  assert.deepEqual(weekDays(entries, '2026-12-26'), [true, false, false, false, false, false, true])
})
test('week crosses the new year', () => {
  assert.equal(weekDays([R(1, 'joyful', '2026-12-31')], '2027-01-01')[4], true)
})
test('months are newest first with separate counts', () => {
  assert.deepEqual(byMonth([R(1, 'joyful', '2026-11-30'), R(2), novenaEntry('stJude', 1, '2026-12-01')]), [
    { month: '2026-12', roses: 1, candles: 1 },
    { month: '2026-11', roses: 1, candles: 0 },
  ])
})
test('milestones use the day they were reached', () => {
  const ten = Array.from({ length: 10 }, (_, i) => R(i, 'joyful', `2026-12-${String(i + 1).padStart(2, '0')}`))
  const m = Object.fromEntries(milestones(ten.toReversed()).map((x) => [x.id, x.reachedOn]))
  assert.equal(m.firstRosary, '2026-12-01')
  assert.equal(m.rosary10, '2026-12-10')
  assert.equal(m.fourSets, null)
  assert.equal(m.firstNovena, null)
})
test('four sets and day 9 are milestones', () => {
  const three = ['joyful', 'sorrowful', 'glorious'].map((s, i) => R(i, s))
  assert.equal(newMilestone(three, [...three, R(9, 'luminous')]), 'fourSets')
  assert.equal(newMilestone([], [novenaEntry('stJude', 8, '2026-12-20')]), null)
  assert.equal(newMilestone([], [novenaEntry('stJude', 9, '2026-12-20')]), 'firstNovena')
})
test('waiting list is separate for each account and keeps the prayed day', () => {
  addWaiting('a', R(1, 'joyful', '2026-12-25'))
  addWaiting('a', R(1, 'joyful', '2026-12-26'))
  assert.deepEqual(readWaiting('a').map((e) => e.prayed_on), ['2026-12-25'])
  assert.deepEqual(readWaiting('b'), [])
})
test('broken waiting list is ignored', () => {
  store.set('prayer-waiting-a', '{"x":1}')
  assert.deepEqual(readWaiting('a'), [])
})
test('merge drops duplicates', () => assert.equal(mergeEntries([R(1)], [R(1), R(2)]).length, 2))
test('garden is on until turned off, per account', () => {
  saveEnabled('a', false)
  assert.equal(readEnabled('a'), false)
  assert.equal(readEnabled('b'), true)
})
```

- [ ] **Step 2:** Run `npm test`. Expected: the new file fails because `log.ts` is missing; the 10 old tests pass.
- [ ] **Step 3:** Implement `log.ts` to the signatures above. Parse dates as local with `new Date(y, m - 1, d)`, never `new Date('YYYY-MM-DD')`. Sort by `prayed_on` before finding milestones.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit "Add prayer garden rules and waiting list".

### Task 2: Database, sync and provider

**Files:** Create `supabase/migrations/004_prayer_log.sql`, `src/features/rewards/api.ts`, `src/features/rewards/RewardsProvider.tsx`. Modify `src/types/database.ts`, `src/features/notifications/useNotifications.ts`, `src/app/router.tsx`, `README.md` (setup step 2: run every file in `supabase/migrations/` in number order).

**Interfaces, consumes:** all of Task 1; `useAuth()`. **Produces:**

```ts
// api.ts
export function sendWaiting(userId: string): Promise<void>        // never throws; one run at a time
export function fetchEntries(userId: string): Promise<PrayerEntry[]> // throws on error
export function deleteEntries(userId: string): Promise<void>      // throws on error
export function fetchEnabled(userId: string): Promise<boolean>    // missing column or row = true
export function saveEnabledRemote(userId: string, on: boolean): Promise<void> // throws on error
// RewardsProvider.tsx
export interface Recorded { isNew: boolean; first: boolean; milestone: MilestoneId | null }
export function useRewards(): {
  available: boolean          // Supabase configured and signed in
  enabled: boolean            // available and switched on
  entries: PrayerEntry[]      // saved plus waiting
  status: 'loading' | 'ready' | 'offline'
  record: (entry: PrayerEntry) => Recorded | null // null when not enabled
  setEnabled: (on: boolean) => Promise<void>      // throws on error, old value kept
  deleteHistory: () => Promise<void>              // throws on error, nothing cleared
}
```

- [ ] **Step 1: Write the migration**

```sql
-- Private record of finished prayers, shown as the prayer garden.
create table public.prayer_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('rosary', 'novena_day')),
  mystery_set text check (mystery_set in ('joyful', 'sorrowful', 'glorious', 'luminous')),
  novena_id text,
  novena_day integer check (novena_day between 1 and 9),
  prayed_on date not null,
  dedupe_key text not null check (length(dedupe_key) <= 200),
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key),
  check (
    (kind = 'rosary' and mystery_set is not null and novena_id is null and novena_day is null)
    or (kind = 'novena_day' and mystery_set is null and novena_id is not null and novena_day is not null)
  )
);

alter table public.prayer_log enable row level security;
revoke all on public.prayer_log from anon, authenticated;
grant select, insert, delete on public.prayer_log to authenticated;

create policy "Users read own prayers" on public.prayer_log
  for select to authenticated using (auth.uid() = user_id);
create policy "Users add own prayers" on public.prayer_log
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Users delete own prayers" on public.prayer_log
  for delete to authenticated using (auth.uid() = user_id);

alter table public.notification_prefs
  add column if not exists garden_enabled boolean not null default true;
```

- [ ] **Step 2:** Add `prayer_log` and `garden_enabled` to `database.ts`. Add `{ onConflict: 'user_id' }` to the three upserts in `useNotifications.ts`, and throw their errors in the two push functions so Profile can show them.
- [ ] **Step 3: Implement `api.ts`.**
  - `sendWaiting` upserts rows one at a time with `{ onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }`. On success, or error code `23514` (the row can never be valid), remove the row from the waiting list. On any other error keep it and go on to the next.
  - `fetchEntries` reads pages of 1,000 ordered by `created_at, id` until a page is shorter than 1,000.
- [ ] **Step 4: Implement `RewardsProvider`** and mount it inside `AuthProvider`.
  - On sign-in and on the window `online` event: send waiting prayers, then load `enabled` and entries. Skip the entries when off. A failed load gives `offline` with the waiting entries.
  - `record` adds to the waiting list and to state synchronously, then sends in the background. `isNew` is false when the key is already known. `first` is true only when status is `ready` and there were no entries. `milestone` is null unless status is `ready`, so an unloaded history cannot announce a false "first Rosary".
  - `deleteHistory` waits for a running send, deletes remotely, then clears the waiting list and state.
  - Changing user clears state at once. Ignore responses for the previous user.
- [ ] **Step 5:** Run `npx tsc -b` and `npm test`. Expected: both exit 0.
- [ ] **Step 6:** Commit "Save finished prayers privately to the account".

### Task 3: Solo Rosary and novena rewards

**Files:** Create `src/features/rewards/Drawings.tsx`, `src/features/rewards/RewardLine.tsx`. Modify `src/features/rosary/progress.ts`, `src/features/rosary/RosaryPlayer.tsx`, `src/app/PrayPage.tsx`, `src/features/novena/NovenaPlayer.tsx`, `tests/rewards.test.ts`.

**Interfaces, produces:**

```ts
export function Rose(props: { className?: string }): JSX.Element   // inline SVG, aria-hidden
export function Candle(props: { className?: string }): JSX.Element // inline SVG, aria-hidden
export function RewardLine(props: { kind: 'rosary' | 'novena_day'; result: Recorded | null }): JSX.Element | null
// rosary/progress.ts
export interface RosaryRun { runId: string; startedAt: number | null }
export function newRun(): RosaryRun
// RosaryProgress gains `run: RosaryRun`. RosaryPlayer gains `run?: RosaryRun`.
```

- [ ] **Step 1: Make `rosary/progress.ts` testable and write the failing tests.** It imports `ROSARY_MYSTERIES` from `constants.ts`, which cannot load in Node because it reads `import.meta.env`. Keep only the `MysterySet` type import and check against the four set names in `progress.ts` instead.

```ts
test('continuing a Rosary keeps its run', () => {
  const run = { runId: 'r1', startedAt: 1000 }
  saveProgress({ mysterySet: 'joyful', index: 5, run })
  assert.deepEqual(readProgress()?.run, run)
})
test('a place saved before rewards still counts', () => {
  store.set('rosary-progress', JSON.stringify({ mysterySet: 'joyful', index: 5 }))
  const saved = readProgress()
  assert.equal(saved?.index, 5)
  assert.equal(saved?.run.startedAt, null)
  assert.ok(saved?.run.runId)
})
```

- [ ] **Step 2:** Run `npm test`. Expected: the two new tests fail. Implement, then run again. Expected: all pass.
- [ ] **Step 3: `RosaryPlayer` and `PrayPage`.** `PrayPage` passes `newRun()` for a new start and the saved run for Continue. The player saves the run with the place, makes a new one on restart, and on the final `advance()` calls `record(rosaryEntry({ runId }, mysterySet, localDate()))` only if `persist` and `prayedLongEnough(startedAt)`. Live rooms use `persist={false}`, so they never record here. Guard against a double tap on Finish.
- [ ] **Step 4: `NovenaPlayer`.** Record in `completeDay` for the day being prayed. Keep the result in its own state, shown on both the resting and completed screens, and cleared by `prayAgain` and "I missed a day". Reopening a rested novena shows no reward.
- [ ] **Step 5: `RewardLine`.** Nothing for `null` or `isNew: false`. Otherwise the drawing with this copy, plus the week count only when status is `ready`, a milestone card if there is one, the privacy note when `first`, and a "See my garden" link:

| | English | Malayalam |
|---|---|---|
| Rose | A rose for your garden | നിങ്ങളുടെ പൂന്തോട്ടത്തിലേക്ക് ഒരു റോസാപ്പൂ |
| Candle | A candle for your garden | നിങ്ങളുടെ പൂന്തോട്ടത്തിൽ ഒരു തിരി |
| Week | You prayed on {n} days this week ("1 day") | ഈ ആഴ്ച {n} ദിവസം നിങ്ങൾ പ്രാർത്ഥിച്ചു |
| Link | See my garden | എന്റെ പൂന്തോട്ടം കാണുക |
| Note | Saved privately to your account. You can turn this off in Profile. | നിങ്ങളുടെ അക്കൗണ്ടിൽ സ്വകാര്യമായി സൂക്ഷിക്കുന്നു. പ്രൊഫൈലിൽ ഇത് ഓഫാക്കാം. |

- [ ] **Step 6:** Run `npx tsc -b` and `npm test`. Expected: both exit 0. Commit "Give a rose or candle when a prayer is finished".

### Task 4: Live group Rosary

**Files:** Modify `src/features/sessions/LivePrayerRoom.tsx`, `src/features/rewards/log.ts`, `tests/rewards.test.ts`.

**Interfaces, produces:** `export function liveRosaryDone(index: number, lastIndex: number, since: number | null, now?: number): boolean` in `log.ts`. Here a `null` start means "not known yet" and is false.

- [ ] **Step 1: Write the failing test**

```ts
test('live Rosary needs the last prayer and five minutes', () => {
  assert.equal(liveRosaryDone(77, 78, 0, 600_000), false)
  assert.equal(liveRosaryDone(78, 78, 0, 299_999), false)
  assert.equal(liveRosaryDone(78, 78, 0, 300_000), true)
  assert.equal(liveRosaryDone(78, 78, null, 600_000), false)
})
```

- [ ] **Step 2:** Run it to see it fail, implement, run it to see it pass.
- [ ] **Step 3:** In `SharedRosaryStudio`, keep the time this person first saw a step for the current mystery set in `sessionStorage` (`live-since-<room>-<set>`), so a reload or reconnect keeps it. When the leader's `place` or the follower's `shared` satisfies `liveRosaryDone`, record `rosaryEntry({ room: roomName }, set, localDate())` once. `lastIndex` comes from `buildRosarySteps(set).length - 1`.
- [ ] **Step 4:** Show `RewardLine` above the live buttons for leader and followers, without the garden link, so nobody leaves the room by accident (add `link?: boolean`, default true).
- [ ] **Step 5:** Run `npx tsc -b` and `npm test`. Expected: both exit 0. Commit "Give everyone in a live Rosary a rose".

### Task 5: Garden, Home, Profile and privacy

**Files:** Create `src/app/GardenPage.tsx`, `src/features/rewards/GardenCard.tsx`, `src/features/rewards/DeleteHistory.tsx`. Modify `src/app/router.tsx` (`/garden`), `src/app/HomePage.tsx`, `src/app/ProfilePage.tsx`, `src/app/PrivacyPage.tsx`.

- [ ] **Step 1: `GardenPage`** follows the spec sketch: `BackLink`, week row, months, milestones, delete.
  - Each month states its counts in words, then draws at most 31 roses and 31 candles, followed by "+n".
  - Week row: day letters, with a filled mark plus a screen-reader label, not colour alone.
  - Unreached milestones appear quietly as "Still to come". English verses, Douay-Rheims:

| Milestone | Reference | English text |
|---|---|---|
| First Rosary | 1 Thessalonians 5:17 | Pray without ceasing. |
| Four sets | Luke 2:19 | But Mary kept all these words, pondering them in her heart. |
| First novena | Acts 1:14 | All these were persevering with one mind in prayer. |
| 10 | Romans 12:12 | Rejoicing in hope. Patient in tribulation. Instant in prayer. |
| 50 | Luke 1:46 | My soul doth magnify the Lord. |
| 150 | Psalm 34:1 (33:2 in Douay-Rheims) | I will bless the Lord at all times, his praise shall be always in my mouth. |

  - Check each English text against a published Douay-Rheims before committing.
  - Empty: invitation and a "Pray now" button. `offline`: show what is on the phone and say the rest will appear when connected. Off: say so and link to Profile.
- [ ] **Step 2: `GardenCard` on Home**, below the main buttons: this month's roses and candles and the days prayed this week, linking to `/garden`. Hidden when off or when there are no entries. Leave the week text out when it would be 0.
- [ ] **Step 3: Profile card "Prayer garden"**: the switch, a garden link when on, and `DeleteHistory`. Delete is shown in the garden and also here, because the garden is hidden when the switch is off. `DeleteHistory` uses `ConfirmDialog`; a failure says a connection is needed and deletes nothing. A failed switch returns to its old position with a message. Catch errors in `togglePref` too.
- [ ] **Step 4: Privacy page, both languages:** finished prayers and dates are collected; they are used only to show the person their own garden; they can be turned off and deleted; date becomes December 2026.
- [ ] **Step 5:** Run `npx tsc -b` and `npm run lint`. Expected: exit 0, and no new errors in real source files. Commit "Add the prayer garden page, switch and privacy details".

### Task 6: Check the whole feature

**Files:** the scratchpad browser scripts (`e2e.mjs`, `dev.mjs`, `lkstub.jsx`), extended with a fake `prayer_log` that enforces the unique key and filters by user. Nothing here is committed.

- [ ] **Step 1:** In en at 390px and ml at 360px, in parallel, check:
  - Continue at the second-last bead with a start time 6 minutes ago: rose and one saved row. With a start 10 seconds ago: finish screen, no reward, no row.
  - Double tap on Finish: one row. Restart and finish again: a second row.
  - Novena day: candle. Reopen the same day: no reward. Repeat the same day: still one row. Day 9: candle and milestone.
  - Offline finish: rose shown and one waiting prayer. Reconnect: sent, list empty, date unchanged.
  - Second account on the same phone sees nothing from the first.
  - 1,205 saved rows give a correct total.
  - Table missing (404): finish screen and Home work, and no error is shown.
  - Leader and follower at the last bead after 5 minutes: one row each, and still one after reconnecting.
  - Off: no row, Home card hidden, delete still works from Profile. A failed delete keeps everything.
  - No overflow on garden, Home, Profile and finish screens. No console errors. The earlier 122 checks still pass.
- [ ] **Step 2:** Run `npm test`, `npx tsc -b`, `npm run lint` and a build to the scratchpad, in parallel where independent. Expected: all exit 0.
- [ ] **Step 3:** Fix what fails, rerun, commit fixes, and get one fresh review of the whole branch.

## Owner steps before release

1. Run `004_prayer_log.sql` in the Supabase SQL editor (and `002_security_fixes.sql` first, if it was never run).
2. With two real accounts, finish a prayer on each and confirm neither can read the other's `prayer_log` rows.
3. Confirm a Profile notification switch keeps its value after a reload.
4. Have a fluent Malayalam speaker read the new text.
5. Build and deploy.
