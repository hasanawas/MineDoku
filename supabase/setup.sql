-- MineDoku accounts. Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Safe to run again: it only creates what is missing.

-- 1. Profiles: one per player, with a unique username (letter case ignored).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

alter table public.profiles enable row level security;

drop policy if exists "Players read their own profile" on public.profiles;
create policy "Players read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "Players create their own profile" on public.profiles;
create policy "Players create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "Players rename themselves" on public.profiles;
create policy "Players rename themselves" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select, insert, update on public.profiles to authenticated;

-- 2. Saves: the player's whole progress (level, gold, diamonds, Treasure Book...) as JSON.
create table if not exists public.player_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_state enable row level security;

drop policy if exists "Players read their own save" on public.player_state;
create policy "Players read their own save" on public.player_state
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Players create their own save" on public.player_state;
create policy "Players create their own save" on public.player_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Players update their own save" on public.player_state;
create policy "Players update their own save" on public.player_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update on public.player_state to authenticated;

-- 3. "Is this username free?" Players can't read each other's profiles,
--    so this answers yes or no without showing anything else.
create or replace function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles p where lower(p.username) = lower(name));
$$;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
