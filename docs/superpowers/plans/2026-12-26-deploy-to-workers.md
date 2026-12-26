# Deploy PrayTogether to Cloudflare Workers

**Goal:** serve the app from Cloudflare Workers instead of Pages. Supabase and LiveKit stay where they are.

**Approach:** a Worker with static assets only. The app is a set of built files, so there is no server code to write, and requests for static files are free. Cloudflare's guide: [Migrate from Pages to Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/).

**Already checked on this computer:** with the configuration below, Wrangler 4.177.0 accepted the build in a dry run. In its local server, `/garden`, `/sessions/…` and `/join/…` opened the app directly, the service worker was served correctly, and the ignored files were not served. Nothing was uploaded.

## Decisions for the owner

| Question | Suggestion |
|---|---|
| Which Cloudflare account? | Confirm before the first deploy. This computer is also used for other projects. |
| Is there a Pages site in use now? | No. This will be the first site. |
| Which address? | Start on the free `workers.dev` address, then add your own domain. |
| Deploy by hand or on every push? | By hand for the first release, then automatic from `main`. |
| What about reminders? | Built. They need the setup in section 2. |

## 1. Prepare the project (code, no account needed)

- [x] Add Wrangler to the project: `npm install -D wrangler@4.177.0`.
- [x] Replace `wrangler.toml` with `wrangler.jsonc`. The Pages setting `pages_build_output_dir` must go:

  ```jsonc
  {
    "name": "pray-together",
    "compatibility_date": "2026-12-25",
    "assets": {
      "directory": "./dist",
      "not_found_handling": "single-page-application"
    }
  }
  ```

- [x] Add `public/.assetsignore`, so stray files are not published. The current build contains 7 `._*` files from a Mac:

  ```txt
  ._*
  .DS_Store
  README.md
  ```

- [x] Add scripts: `"deploy:check": "npm run build && wrangler deploy --dry-run"` and `"deploy": "node scripts/check-release.mjs && npm test && npm run build && wrangler deploy"`.
- [x] Stop a deploy when one of the four `VITE_` values is missing, or is a secret key. Without them the app builds, but has no sign-in.
- [x] Reload once when a page file is missing (Vite's `vite:preloadError` event). After a release, someone with the old app open can ask for a file that no longer exists, and would see "Something went wrong".
- [x] Privacy page: also mention the saved time and the live session of a finished prayer, in both languages.
- [x] README: replace the Pages instructions.
- [x] Run the unit tests, browser checks and `npm run deploy:check`.
- [ ] **Before anyone is invited:** fix the group permissions, see "Must fix" below.

## 2. Prepare Supabase (live database, owner)

- [ ] Create a Supabase project.
- [ ] Run the files in `supabase/migrations` in order: 001, 002, 004, 005 (there is no 003). Do this **before** the app is released.
- [ ] With two real accounts, confirm that neither can read the other's `prayer_log`.
- [ ] Deploy the Edge Function `livekit-token` and set its secrets `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
- [ ] Set up reminders as described in `README.md`: keys, function secrets, `send-reminders` and the job that calls it every minute.
- [ ] In Authentication settings, set the Site URL to the new address and add it to the redirect URLs. Otherwise Google sign-in and confirmation emails lead to the old address.

## 3. First deploy (needs the owner's go-ahead)

- [ ] Copy `.env.example` to `.env.local` and fill in the four `VITE_` values. They are built into the app and visible to everyone, so use only the **anon** key, never the service role key. Settings in the Workers dashboard do not reach a built app; these values must exist when it is built.
- [ ] `npx wrangler login`, then `npx wrangler whoami` to confirm the account.
- [ ] Merge `prayer-garden` and release from `main`.
- [ ] `npm run deploy`. The result is `https://pray-together.<your-subdomain>.workers.dev`.

## 4. Check the live address on a real phone

- [ ] Sign up, confirm the email, sign in, and sign in with Google.
- [ ] Open a group link and an invite link directly.
- [ ] Finish a Rosary and see the rose after a reload.
- [ ] "Read to me" and Listen, in English and Malayalam, on Android and iPhone.
- [ ] Two phones in one live room: sound, shared beads, and a rose for both.
- [ ] Install to the home screen, then open it without a connection.
- [ ] Turn on reminders, plan a session 31 minutes ahead and receive the reminder with the app closed. On an iPhone the app must be installed to the home screen first.
- [ ] A Profile switch keeps its value after a reload.
- [ ] A fluent Malayalam speaker reads the new text.

## 5. Move to your own domain

- [ ] Add the domain as a [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) of the Worker.
- [ ] Update the Supabase Site URL and redirect URLs again.
- [ ] People who installed the app from another address must install it and sign in again. Prayers still waiting on a phone to be sent stay with the old address, so ask people to open the old app online once before the move.

## 6. Automatic deploys (later)

- [ ] Connect the GitHub repository in Workers Builds. Production branch `main`, build command `npm test && npm run build`, deploy command `npx wrangler deploy`.
- [ ] Put the four `VITE_` values under **Build variables**, not runtime variables.
- [ ] Preview addresses are public and would use the live database. Leave previews off until there is a separate test database.

## If something goes wrong

- App: `npx wrangler rollback` returns to the previous version. The database is not rolled back.
- Migration 004 only adds a table and one column, so the older app keeps working with it.

## Must fix before launch: group permissions

A test against the real migrations showed that any signed-in person can read every invite, and can add themselves to any group, even a private one, as its admin. The app does not offer this, but someone who calls the database directly can do it. To fix:

- Joining directly: only public groups, only as `member`. The person who created a group can add themselves as `admin`.
- Joining by invite: through a database function that checks the link.
- Invites: readable only by the leaders of the group.

## Known limits

- A repeating schedule creates only its first 8 sessions. After those there are no sessions and no reminders until a new schedule is made.
- Reminders go to one phone per account, the last one where they were turned on.
- Calendar sync is a placeholder.
- Guided audio files, when you have them, belong in Supabase Storage: Workers does not serve parts of a file, which Safari may need for playback.
