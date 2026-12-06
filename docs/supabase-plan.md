# Supabase plan (not built yet)

The game runs fully in the browser today and saves progress in `localStorage`.
When accounts are added, only `src/services/auth.js` and `src/services/progress.js`
need to change. Supabase's free tier covers this.

## Sign-in
- Email sign-in with a magic link (`supabase.auth.signInWithOtp`), so no passwords to store.
- After the first sign-in the player must pick a username before playing on.

## Tables
```sql
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null,
  created_at timestamptz default now()
);
-- Usernames are unique regardless of letter case.
create unique index profiles_username_unique on profiles (lower(username));

-- One row per player: the same shape as the browser save in src/services/progress.js.
create table player_state (
  user_id uuid primary key references profiles on delete cascade,
  level int not null default 1,
  cleared int not null default 0,
  gold int not null default 0,
  diamonds int not null default 0,
  compasses int not null default 3,
  maps int not null default 1,
  finds jsonb not null default '{}',
  daily jsonb not null default '{}',
  updated_at timestamptz default now()
);
```

Row level security: each player can read only their own row. Gold, diamonds and
power-ups should change only through server functions (for example a Supabase Edge
Function that checks a cleared level and pays out), so they can't be edited in the browser.

## Moving guest progress
On first sign-in, upload the guest progress from `localStorage` so nothing is lost.
