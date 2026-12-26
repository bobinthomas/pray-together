# PrayTogether

A mobile-first app for praying the Rosary together, in English and Malayalam. People join groups, plan prayer times, pray alone or in a live room, share intentions and grow a private prayer garden.

## How it is built

Everything runs on Cloudflare, in one Worker:

| Part | With |
|---|---|
| App | Vite, React 19, TypeScript, Tailwind CSS, served as static files |
| Server (`/api`) | `worker/` |
| Database | D1, tables in `migrations/` |
| Sign-in | Google |
| Live rooms: shared beads | A Durable Object for each session (`worker/room.ts`) |
| Live rooms: voices | RealtimeKit |
| Reminders | Web Push, sent by a job that runs every minute |

## Run it on your computer

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev:api   # the server and its local database
npm run dev       # in a second window: the app
```

Open [localhost:5173/dev-sign-in?as=Maria](http://localhost:5173/dev-sign-in?as=Maria) to sign in without Google. Use other names for more people. This page exists only in development.

Everything stays on your computer. The keys in `.dev.vars` are only needed to try Google sign-in, reminders or voices.

`npm run preview` shows the built app at [localhost:8787](http://localhost:8787), with installing and offline use. Remove `APP_ORIGIN` from `.dev.vars` for this.

```bash
npm test               # all tests, including the real server code
npm run deploy:check   # build and check a release, uploads nothing
```

## Put it online

Do these steps once.

1. **Account.** `npx wrangler login`, then check with `npx wrangler whoami` that it is the right one.
2. **Database.** `npx wrangler d1 create pray-together` and let it add the id to `wrangler.jsonc`.
3. **Keys.** Get them as described below. Save each one with `npx wrangler secret put NAME`. Never put them in a file that is committed.
4. **Release.** `npm run deploy` runs the tests, builds the app, updates the database and publishes. It stops if a required key is missing.

For later releases only step 4 is needed. `npx wrangler rollback` returns to the previous version of the app, but does not undo changes to the database.

### Google sign-in

Required: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

1. In the [Google Cloud console](https://console.cloud.google.com/auth/overview), create a project and fill in the consent screen: app name, your email, audience **External**.
2. Create an OAuth client of type **Web application** with these redirect addresses:
   - `https://YOUR-ADDRESS/api/auth/google/callback`
   - `http://localhost:5173/api/auth/google/callback`
3. **Publish** the consent screen. While it says "Testing", only people you list there can sign in.

When the app moves to another address, add the new redirect address first.

### Reminders

Required: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`

Create the pair with `npx web-push generate-vapid-keys`. The subject is `mailto:` and an address where push services can reach you. Keep the pair: with a new one, everyone has to turn reminders on again.

### Live voices

Optional: `REALTIME_ACCOUNT_ID`, `REALTIME_APP_ID`, `REALTIME_PRESET`, `REALTIME_API_TOKEN`

Without these the beads of a live room still work, but there is no sound.

1. In the Cloudflare dashboard, open **RealtimeKit** and create an app. Its id is `REALTIME_APP_ID`.
2. Create a preset of the type **Voice** that lets everyone speak. Its name is `REALTIME_PRESET`.
3. Create an API token with the **Realtime** permission. That is `REALTIME_API_TOKEN`.

## Limits of the free plan

- About 45 reminders each minute. A reminder can be five minutes late, so about 225 people can be reminded of prayers that start at the same time. The paid plan allows more: raise `BATCH` in `worker/reminders.ts`.
- Reminders go to one phone for each account, the last one where they were turned on.
- Recordings for guided prayer (`public/audio`) are served whole. Check playback on an iPhone before relying on them.

## Folders

```
src/app/         Pages
src/features/    Sign-in, groups, sessions, Rosary, garden, reminders
src/lib/         Shared helpers, calls to the server
worker/          The server
migrations/      Database tables
tests/           Tests for the app's rules and the whole server
```

## License

Private — parish pilot use.
