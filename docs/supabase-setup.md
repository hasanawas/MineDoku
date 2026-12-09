# Accounts with Supabase

No email, no password. Each phone signs itself in the first time the game opens
(Supabase anonymous sign-in) and gets a unique username like `Miner48213`. Players
can add their own name in Settings; the game shows it instead of the username.
Progress is saved on the phone and synced to the account. Free tier only.

## How it works
- `src/services/config.js`: the project URL and publishable key (never the secret / service role key).
- `src/services/auth.js`: signs the phone in, gets its profile (`claim_profile()`), saves the player's name.
  No connection: they play as a guest on the phone; the next launch online signs them in and keeps that progress.
- `src/services/progress.js`: saves to the phone first, then to the account (after a short pause, and on leaving the app).
- `supabase/setup.sql` also has `weekly_scores` for the weekly leaderboard, reached only through
  `submit_week_score()` (a player raises their own count) and `week_leaderboard()` (top 10 plus your row).
  Run the whole file again after an update: it only adds what is missing.
- `supabase/setup.sql`: `profiles` (unique username, case ignored, plus `display_name`) and `player_state`
  (the save as JSON), with row level security so each player only reaches their own rows.
- `src/vendor/supabase/`: supabase-js bundled into one file (no build step).

Note: the account lives on the phone. If the app's data is cleared or the phone is lost, that progress
can't be recovered. Linking an email later (optional) would fix that.

## Dashboard setup (once)
1. **SQL Editor** > New query > paste `supabase/setup.sql` > Run.
2. **Authentication > Sign In / Providers**: turn on **Allow anonymous sign-ins**, Save.
