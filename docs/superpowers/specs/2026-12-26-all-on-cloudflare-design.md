# Everything on Cloudflare

**Why:** the owner wants one provider and no Supabase. There are no users yet, so nothing has to be moved.

**Approved:** all on Cloudflare, Google sign-in only, free plan.

## Approaches

| Approach | Trade-off |
|---|---|
| **One Worker for the app and its API (chosen)** | One deploy and one place for every access rule |
| Keep Supabase and only host on Workers | Already built, but three providers |
| Google plus email and password | Needs the paid plan (password hashing takes more than 10 ms) and a domain for email. Can be added later. |

## Parts

- **Worker** (`worker/`): serves `/api/*`. Everything else is a static file.
- **D1**: all data. Only the Worker can reach it. Each route checks membership or leadership itself. No answer tells an outsider whether a private group exists.
- **Sign-in**: Google's code flow with state, nonce and PKCE. The session is a random token in an HttpOnly cookie; the database holds only its hash. Changing requests must come from the app's own address.
- **Live room**: one Durable Object for each session. It keeps the current bead, passes it on, and tells phones when a session starts or ends. Only the leader can move the beads.
- **Sound**: RealtimeKit, voice only. The Worker hands out short tokens to members. The beads keep working when the sound does not.
- **Reminders**: a job every minute, at most 20 messages each run, because the free plan allows 10 ms of computing time and 45 messages took about 12 ms when measured. A reminder may be 5 minutes late, so about 100 people can be reminded of the same minute.
- **Repeating schedules**: the same job keeps the next 14 days filled, at the same local time also when the clocks change.

## Rules that change

- Anyone may join a public group as a member. A private group needs an invite. The creator is the admin.
- Only leaders can make invites, and nobody can list them.
- Phone sign-in and email sign-in are gone. Calendar sync, which never worked, is gone.

## Must stay the same

Prayer screens, garden, "Read to me", both languages, praying offline after signing in once, and prayers waiting on the phone until they can be sent.

## Testing

The API runs in the real Workers runtime on this computer, with a real D1 database and Durable Objects. Google, the push services and RealtimeKit are stand-ins. Real sound, real Google sign-in and a real phone can only be tested after the first deploy.
