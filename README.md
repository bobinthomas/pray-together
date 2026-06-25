# PrayTogether

A mobile-first PWA for communal Rosary prayer — connect with groups, schedule sessions, pray live or async, and share intentions.

## Stack

- **Frontend:** Vite + React 19 + TypeScript + Tailwind CSS
- **Backend:** Supabase (Auth, Postgres, Realtime, Storage, Edge Functions)
- **Live audio:** LiveKit Cloud
- **Hosting:** Cloudflare Pages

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
2. Run the migration in `supabase/migrations/001_initial_schema.sql` via the SQL editor
3. Enable Auth providers: Email, Google OAuth, Phone (optional, requires SMS provider)
4. Deploy Edge Functions:

```bash
supabase functions deploy livekit-token
supabase functions deploy calendar-sync
supabase functions deploy send-reminders
```

5. Schedule `send-reminders` via Supabase cron (every 1 minute) or external cron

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

## Deploy to Cloudflare Pages

```bash
npm run build
npx wrangler pages deploy dist
```

Set environment variables in Cloudflare Pages dashboard:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_LIVEKIT_URL`
- `VITE_VAPID_PUBLIC_KEY`

## Environment variables

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `VITE_LIVEKIT_URL` | LiveKit server URL (wss://...) |
| `VITE_VAPID_PUBLIC_KEY` | Web Push VAPID public key |

Edge Function secrets (set in Supabase dashboard):
- `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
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
