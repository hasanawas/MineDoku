# Accounts with Supabase

Players sign in with their email and a 6-digit code (no password, the same steps
for new and returning players), then pick a unique username. Their progress is
saved on the phone and synced to their account, so it follows them to a new phone.
Everything here fits Supabase's and Brevo's free tiers.

## How it works
- `src/services/config.js`: the project URL and publishable (anon) key. Empty = accounts off, guest play only.
- `src/services/auth.js`: email code (`signInWithOtp` + `verifyOtp` type `email`), usernames, sign out.
- `src/services/progress.js`: saves to the phone first, then to the account (debounced, and on leaving the app).
  Same account on two phones: the newest save wins. A guest who signs in keeps whichever got further.
- `src/ui/account.js`: the sign-in pop-up (email, 6 code boxes, username with a live "is it free?" check).
- `supabase/setup.sql`: tables `profiles` (unique username, case ignored) and `player_state` (the save as JSON),
  with row level security so each player only reaches their own rows, plus `username_available()`.
- `src/vendor/supabase/`: supabase-js bundled into one file (no build step), loaded only when accounts are on.

## Dashboard setup (once)
1. **SQL Editor** > New query > paste `supabase/setup.sql` > Run.
2. **Authentication > Sign In / Providers > Email**: Email on, "Confirm email" on.
3. **Authentication > Emails > Templates**: in both **Magic link** and **Confirm signup**, replace the body with
   ```html
   <h2>Your MineDoku code</h2>
   <p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
   <p>Type it in the game. It expires in 1 hour.</p>
   ```
   (no link, so players always use the code; it also works in the Android app.)
4. **Custom SMTP** (needed for real players: Supabase's own mailer only sends to the project's team):
   free Brevo account (300 emails/day) > add and verify a sender email > SMTP & API > generate an SMTP key.
   Then Authentication > Emails > SMTP Settings: host `smtp-relay.brevo.com`, port `587`,
   user = Brevo login email, password = the SMTP key, sender = the verified email, name `MineDoku`.
5. **Project Settings > API keys**: copy the Project URL and the **publishable / anon** key into
   `src/services/config.js`. Never the service role / secret key.

## Later
Gold and diamonds are written by the game itself, so a determined player could edit their own save.
If that matters (leaderboards, real-money items), move payouts into a Supabase Edge Function.
