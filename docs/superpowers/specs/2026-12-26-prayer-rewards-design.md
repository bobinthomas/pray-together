# Prayer rewards design

Status: approved 2026-12-26, including the choices marked "my call".

**Why:** encourage people to keep praying and, later, help groups feel they are
praying together. The requirements document asks for "gentle prayer streaks and
personal history (optional, non-gamified)" and rules out aggressive
gamification and leaderboards.

## Goals (step 1, personal rewards)
- A rose for each finished Rosary and a candle for each novena day.
- "Days prayed this week" and a few milestone cards.
- Saved privately to the account, so a new phone keeps everything.
- Works offline, in English and Malayalam, and can be turned off.

## Not in step 1
- The group garland. It is step 2, with its own design. Each person will choose
  whether their prayers count, and groups will see totals only.
- Real gifts, vouchers, donations, points, levels and rankings.
- Prayers from before launch: the app has no record of them.
- Guided audio sessions: the app cannot tell whether someone prayed along.

**Anti-goals:** no guilt messages, no broken streaks, nothing ever wilts, and
nobody else sees what a person prayed.

## Approaches
- On the phone only: simplest, but lost with the phone and no group totals.
- **Saved to the account (chosen):** survives a new phone and allows step 2.
  Needs one new table and a privacy page update.
- Group first: nothing for people who pray alone.

## What people see

Finish screen. The rose shows at once and never waits for the network:

```
        Rosary complete
     Peace be with you
   (rose)  A rose for your garden
   You prayed on 4 days this week
   [ Pray again ]  [ See my garden ]
```

The first reward also says: "Saved privately to your account. You can turn this
off in Profile."

My garden (`/garden`):

```
  < Back
  My garden
  This week   S  M  T  W  T  F  S
              *     *  *     *
  December    12 roses   9 candles
              (drawn roses and candles)
  November    8 roses
  Milestones  First Rosary      12 Dec
              First novena      20 Dec
```

- Home has one small summary card linking to the garden. It appears after the
  first prayer. Profile also links there. The bottom menu does not change.
- An empty garden invites the first prayer. "0 days this week" is never shown.
- Roses and candles are simple drawings in the app's colours, always with a
  written count for screen readers and low vision.
- Weeks start on Sunday (my call).

**Milestones** (my call): first Rosary, all four sets of mysteries, first
finished novena, then 10, 50 and 150 Rosaries. Each has a short Bible
reference. English uses the public-domain Douay-Rheims text. Malayalam shows
the reference only until someone supplies verses from a published Bible.

## Rules
- **Rosary:** a rose when the last prayer is finished, by voice, tap or timer.
  Several Rosaries in one day each earn one.
- **No skipping:** at least 5 minutes must pass from the start (my call). The
  start time is saved with the bead position, so stopping and continuing later
  still counts. Positions saved before this update count too. If it was too
  quick, the normal finish screen appears with no rose and no comment.
- **Novena:** one candle per novena day. Repeating that day on the same date
  adds nothing. Catching up on missed days counts. Reopening a novena already
  prayed today does not show the reward again. Day 9 finishes the novena.
- **Live group Rosary:** the leader and followers each earn one rose when the
  shared Rosary reaches the last prayer, if they were there for at least
  5 minutes. Reconnecting never adds a second one.
- **Missing a day** changes nothing already earned.

## Turning it off and deleting
- A Profile switch, "Prayer garden", is on by default and applies to the whole
  account. Off means new prayers are **not saved**, and the garden, Home card
  and reward lines are hidden. Past prayers stay unless deleted.
- Every phone asks the account before it sends. If the garden was turned off on
  another phone, prayers still waiting on this one are dropped, not sent.
- "Delete my prayer history", in the garden and in Profile, removes everything after a
  confirmation, including prayers still waiting to be sent. It needs a
  connection, and says so if there is none.
- With no sign-in configured, rewards are hidden.

## Data
New migration `004_prayer_log.sql`. Number 003 is skipped because the deleted
003 may already have run on the live database.

- Table `prayer_log`: `user_id` (deleted with the account), `kind` (`rosary` or
  `novena_day`), `mystery_set`, `novena_id`, `novena_day`, `prayed_on` (date),
  `dedupe_key`, `created_at`, unique on `(user_id, dedupe_key)`.
- People can read, add and delete only their own rows. Nobody can edit rows.
- `notification_prefs.garden_enabled`, default true. That table is already
  private to its owner; `profiles` is readable by every signed-in user.
- Dedupe key: solo Rosary uses an id made at the start and renewed on restart;
  a novena uses novena, day and date; a live Rosary uses room and mystery set.
- `prayed_on` is the phone's date when the prayer finished, not when it synced.
- Milestones and totals are worked out from the log. Totals must stay right
  beyond the database's default limit of 1,000 rows per request.

**Offline:** each prayer goes first into a waiting list on the phone, kept
separately for each account, then is sent. The list is sent at sign-in, app
start, reconnection, return to the app and after each prayer, one row at a time so one bad row
cannot block the rest. If the table does not exist yet, the list waits quietly.
The on/off setting is remembered on the phone for offline use.

## Also changed
- Privacy page in both languages: what is saved, why, how to delete it, and a
  new date.
- README setup steps: list every migration, not only 001.

## Checks
- Unit tests, in a plain module with no app imports: week days, milestones,
  dedupe keys, the 5-minute rule and the waiting list.
- Browser: stop, continue and finish; fast skipping; novena reopened the same
  day; day 9; offline then reconnect; two accounts on one phone; live leader
  and follower; rewards off; delete; Malayalam at 360px.
- After the migration is applied: two real accounts cannot read each other's
  rows. The fake test backend cannot prove this.

## Left to the builder
File layout, the drawings, exact wording, and how totals are fetched. No new
dependencies.
