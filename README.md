# PrayTogether

A mobile-first PWA for communal Rosary prayer — connect with groups, schedule sessions, pray live or async, and share intentions.

## Stack

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS
- **Backend:** Supabase (Auth, Postgres, Realtime, Storage, Edge Functions)
- **Live audio:** LiveKit Cloud
- **Hosting:** Cloudflare Workers (static assets)

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

### 3. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Run every file in `supabase/migrations/` via the SQL editor, in number order
3. Enable Auth providers: Email, Google OAuth, Phone (optional, requires SMS provider)
4. Deploy Edge Functions:

```bash
supabase functions deploy livekit-token
supabase functions deploy calendar-sync
supabase functions deploy send-reminders
```

5. Set up reminders, see [Reminders](#reminders)

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### 5. Build for production

```bash
npm run build
npm run preview
```

## Reminders

A job in the database calls the `send-reminders` function every minute. The function sends the reminders that are due to people's phones.

1. Create a key pair with `npx web-push generate-vapid-keys`. The public key is also `VITE_VAPID_PUBLIC_KEY` in the app. Keep the pair: with a new one, everyone has to turn reminders on again.
2. Set these Edge Function secrets in the Supabase dashboard: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:` and an address where push services can reach you) and `CRON_SECRET` (a long random text).
3. Enable the extensions `pg_cron` and `pg_net`, then run this in the SQL editor with your own values:

```sql
select vault.create_secret('https://YOUR-PROJECT.supabase.co', 'project_url');
select vault.create_secret('THE SAME TEXT AS CRON_SECRET', 'cron_secret');

select cron.schedule('send-reminders', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$);
```

## Deploy to Cloudflare Workers

The settings are in `wrangler.jsonc`. The `VITE_*` values from `.env.local` are built into the app, so set them before you build. Everyone can read them: never use a secret or service role key.

```bash
npm run deploy:check   # build and check, uploads nothing
npm run deploy         # test, build and publish
```

## Environment variables

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `VITE_LIVEKIT_URL` | LiveKit server URL (wss://...) |
| `VITE_VAPID_PUBLIC_KEY` | Web Push VAPID public key |

Edge Function secrets (set in Supabase dashboard):
- `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional, for calendar sync)

## Features

- User auth (email, Google, phone OTP)
- Public/private prayer groups with invite links
- Recurring and one-time session scheduling
- Async guided Rosary player with mystery walkthrough
- Live voice prayer rooms via LiveKit
- Prayer intentions wall with anonymous posting
- Push notification reminders (30/10 min + daily prompt)
- Offline schedule caching via PWA service worker

## Project structure

```
src/
  app/           # Route pages
  components/    # Shared UI
  features/      # Auth, groups, scheduling, sessions, intentions, notifications
  lib/           # Supabase client, utilities
supabase/
  migrations/    # Database schema + RLS
  functions/     # Edge Functions
```

## License

Private — parish pilot use.
