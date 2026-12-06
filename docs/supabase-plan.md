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

create table level_results (
  user_id uuid references profiles on delete cascade,
  level_id int not null,
  best_time int not null,      -- seconds
  hints_used int not null,
  completed_at timestamptz default now(),
  primary key (user_id, level_id)
);
```

Row level security: each player can read and write only their own rows.

## Moving guest progress
On first sign-in, upload the guest progress from `localStorage` so nothing is lost.
