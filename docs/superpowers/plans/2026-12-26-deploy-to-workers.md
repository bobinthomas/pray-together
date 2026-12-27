# Put PrayTogether online

The app and its whole back end run in one Cloudflare Worker. How it works is in the [design](../specs/2026-12-26-all-on-cloudflare-design.md). The commands and keys are in the [README](../../../README.md), "Put it online".

This replaces the earlier plan, which kept Supabase and LiveKit. Two of its open points are solved: people can no longer add themselves to a private group, and repeating prayers no longer stop after 8 sessions.

## Decisions for the owner

| Question | Suggestion |
|---|---|
| Which Cloudflare account? | Confirm before the first deploy. This computer is also used for other projects. |
| Which address? | Start on the free `workers.dev` address, then add your own domain. |
| Is `privacy@praytogether.app` a real mailbox? | The privacy page names it. Set it up or give another address. |
| Deploy by hand or on every push? | By hand for the first release. |

## First release (needs the owner's go-ahead)

- [ ] Merge `prayer-garden` into `main`.
- [ ] Follow "Put it online" in the README.

## Check the live address on real phones

- [ ] Sign in with Google with an account that is not the owner's.
- [ ] Open an invite link while signed out: sign in, then land in the group.
- [ ] Finish a Rosary and see the rose after a reload.
- [ ] "Read to me" and Listen, in English and Malayalam, on Android and iPhone.
- [ ] Two phones in one live room: voices, mute, shared beads, a rose for both. **Voices have only been tested with a stand-in, never with the real service.**
- [ ] Turn the connection off and on during live prayer.
- [ ] Install to the home screen, then open it without a connection.
- [ ] Turn on reminders, plan a session 31 minutes ahead and receive the reminder with the app closed. On an iPhone the app must be installed to the home screen first.
- [ ] Watch the CPU time of the Worker in the dashboard. The free plan allows 10 ms for each request.
- [ ] A fluent Malayalam speaker reads the new text.

## Move to your own domain

- [ ] Add the redirect address of the new domain to the Google client.
- [ ] Add the domain as a [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) of the Worker.
- [ ] People who installed the app from the old address must install it again, sign in, and turn reminders on again. Prayers still waiting on a phone stay with the old address, so ask people to open the old app online once before the move.

## If something goes wrong

`npx wrangler rollback` returns to the previous version. The database is not rolled back.
