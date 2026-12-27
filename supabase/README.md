# Supabase

Project: **createarn** (`xnflmjovcxfdlfnbnfix`, eu-west-1). The app reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` from `.env` (the admin app reads the same file).

- `migrations/` — the schema, Row Level Security, money functions and storage bucket. Apply with
  `supabase db push --remote`.
- `seed.sql` — the sample businesses, gigs, creators and videos. Rebuild it from `src/data/sample.js`
  with `node supabase/scripts/build-seed.mjs`, load it with
  `supabase db query --remote -f supabase/seed.sql`. Passing an email
  (`node supabase/scripts/build-seed.mjs owner@example.com`) also invites that address as the first
  admin Owner; don't commit a seed with a real address in it (this repository is public).
- `config.jsonc` — auth settings, pushed with `supabase config push`. Only what it declares changes.

## Who can do what

| | Reads | Writes |
|---|---|---|
| Anyone | settings, businesses, live campaigns | — |
| Creator | all creators' public profiles, own videos, own private details and withdrawals | own profile, bank, videos (always start unpaid), `withdraw()` |
| Business | own private details, videos and fundings on own campaigns, own wallet | own profile, campaigns (drafts at platform fee), `top_up_wallet()`, `fund_campaign()`, `decide_video()` |
| Main admin | everything | everything, plus adding admin users and choosing their pages |
| Admin users | what their pages show (bank details, wallets and the audit log need the right page) | by page: videos, campaigns, creators, businesses, money, complaints, settings |

Admin powers need a session signed in with an **emailed link**, and the session's email must match
the team list. A password session never counts as admin, because while email
confirmation is off anyone could sign up with a team member's address.

There is one main admin (role `owner`), who can't be changed or removed from the app. Everyone else is an
admin user with a list of pages. The rules are in `migrations/20261216170000_main_admin_and_pages.sql`.

## Test accounts (made by the end-to-end test, 14–15 Dec 2026)

The two email accounts share a test password, kept in `supabase/TEST_ACCOUNTS.local.md` (not in git). None are real people; delete them before launch
(Authentication → Users in the Supabase dashboard).

- Business: `e2e-business@createarn.test` — "E2E Test Bakery", campaign "E2E bread taste test"
- Creator: `e2e-creator@createarn.test` — "Ezra Testcreator", one paid video, one ₦16,000 withdrawal
- Creator made by a simulated TikTok log-in: "Tolu TikTokTester" (TikTok open_id `e2e-test-open-id-001`,
  no password; its address ends in `@tiktok.createarn.com`)

## Log in with TikTok

`api/tiktok/callback.js` gets TikTok's confirmation, then `linkedUser` (in `api/tiktok/_lib.js`)
looks in `tiktok_links` for the account linked to that TikTok and sends the browser a one-time code
that the app swaps for a session. With no linked account it saves nothing and sends them to sign up:
accounts are made with an email, because TikTok never shares one. After signing up (or from the
Profile) the creator links TikTok through `api/tiktok/link.js`.

These functions need two more environment variables in Vercel (Settings → Environment Variables):
`SUPABASE_URL` (or the existing `VITE_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY`, the project's
secret key from Supabase (Project Settings → API keys). Never put the secret key in `.env` files the
browser build reads, or in git.

## TikTok insights (TikTok API for Business)

When `TIKTOK_BIZ_APP_ID` and `TIKTOK_BIZ_APP_SECRET` are set in Vercel, "Continue with TikTok" uses the
Business app ("createarn" in the TikTok for Business portal) instead of Login Kit. TikTok returns to
`/auth/tiktok-creator/callback`, which `vercel.json` rewrites to `/api/tiktok/callback?app=biz`.

- The creator's TikTok tokens are kept in `tiktok_tokens` (service role only) and refreshed there.
- `POST /api/tiktok/insights` reads a submitted video from TikTok: views, likes, viewers in Nigeria,
  average watch time, share watched to the end, and where the views came from (For You, Following…).
  It saves them on the video with `stats_checked_at`. It runs when a video is submitted and again when
  the business opens its approval queue (if the numbers are over 6 hours old).
- Numbers from the creator's browser can't be marked as checked. Once the server has read them, nobody
  in the app can change them, and `settle_video` never pays for more views than TikTok counted.
- TikTok fills in viewer countries and watch time 24–48 hours after posting.
- The Business app gives a different TikTok ID from Login Kit, so a creator who connected through Login
  Kit has to connect again from the Profile. Only test accounts exist so far.

## Approving and paying videos

The rules are in `migrations/20261216120000_fair_approval.sql` and `src/lib/approvals.js`.

1. The business has 24 hours to approve or decline. `approval-clock` (pg_cron, every 5 minutes) reminds
   it with 4 hours left, then hands the video to the admin team ("Admin review").
2. A creator can ask the team, once, to look at a decline: `ask_review()`.
3. An approved video is counted until 7 days after it was submitted. `count-views` (pg_cron, every 10
   minutes) calls `api/tiktok/settle.js` on the live site, which reads the views every 12 hours. `pay` is
   what the video has earned so far; it counts as spent, so the money is kept for that creator.
4. On day 7 the view check runs on the server and `settle_video()` pays the real views, ready to
   withdraw. Borderline checks, and videos TikTok won't give numbers for, go to the team.
5. When TikTok stops listing a video, `missing_at` is set (`migrations/20270101090000_missing_videos.sql`).
   The creator is emailed which video it is (`migrations/20270102090000_say_which_video.sql`), and the
   business and the team see a note. It's cleared if the video comes back.
6. For 30 days after a video is paid, `settle.js` looks once a day whether it's still up. `paid_checks`
   keeps the answer. Only the team can read it: it adds to the creator's account check, and nothing else.

Emails to the team go to the main admin and to admin users with the Videos page, once they've signed in to the admin app.

## Emails

Sent with Resend from two edge functions. The key is a Supabase secret, kept locally in `.env.resend`
(not in git).

- `auth-email` is the Supabase Auth "send email" hook: 6-digit sign-up codes and log-in links.
- `send-emails` sends what is waiting in `email_outbox`. Database triggers fill that table when a
  video is sent in, about to run out of time, approved, paid, held or declined, a campaign is funded or ends, or a withdrawal is made or
  fails. A new row wakes the function; `retry-emails` (pg_cron) retries failures every 5 minutes,
  up to 5 tries in a day.
- `scripts/turn-on-email.sh` deploys both and turns everything on. Sign-up codes wait until the live
  site has the code screen. The hook is set there and not in `config.jsonc`, because its secret would
  have to be set for every CLI command.
- The design is in `functions/_shared/email.js`. Its pictures are `public/email/*.png`, made from
  `email-art/art.html`, and load from www.createarn.com, so put the site live before the functions.
- `node supabase/scripts/test-emails.mjs` checks the wording without sending anything.
- A few old test accounts were made by TikTok log-in and have a made-up address. They get no emails.

## Before going live

- Run `bash supabase/scripts/turn-on-email.sh` (see Emails) until it says "Done".
- Add the live admin address to `additional_redirect_urls`.
- Payments are still simulated (`src/lib/paystack.js`): wallet top-ups and Paystack funding accept
  any reference. Replace them with Paystack checkout and a webhook in an edge function.
- Delete the sample data and the test accounts above.

## Who logged in, and who did what

The admin app calls `admin_checkin()` when it opens. It writes "Logged in" (once for each log-in) or "Opened the
admin" (once a day) to `audit_log`. Who and when always come from the server
(`migrations/20261216200000_admin_logins.sql`). The Audit log page shows it a day at a time.

## Complaints

Creators and businesses write to the team from Help (the list they pick from is in `src/lib/complaints.js`),
and the team answers on the admin's Complaints page. Suspended accounts can still write. Everything goes
through the functions in `migrations/20261216210000_complaints.sql`. The team gets an email when someone starts
waiting for a reply. The person who wrote gets an automatic "we've received it" (in the conversation and by
email, `migrations/20261216220000_complaint_received.sql`), then an email with each reply.

## The admin's day-by-day pages

Videos, Campaigns, Creators, Businesses and Money open on one day at a time: what came up, what's to do and
what's done. The rules for what counts are in `src/admin/dayIssues.js`. Issues with no decision of their own
are marked as done by hand and kept in `issues_done` (`migrations/20261216190000_issues_done.sql`).
