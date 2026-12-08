-- MineDoku accounts. Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Safe to run again: it only creates what is missing.
--
-- No email or password: each phone signs in on its own (Supabase anonymous sign-in),
-- gets a unique username like Miner48213, and the player can add their name.

-- 1. Profiles: a unique username (given automatically) and the player's own name.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text check (display_name is null or char_length(display_name) between 1 and 20),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));
-- (for a database set up with the first version of this file)
alter table public.profiles add column if not exists display_name text
  check (display_name is null or char_length(display_name) between 1 and 20);
drop function if exists public.username_available(text);
drop policy if exists "Players create their own profile" on public.profiles;
drop policy if exists "Players rename themselves" on public.profiles;

alter table public.profiles enable row level security;

drop policy if exists "Players read their own profile" on public.profiles;
create policy "Players read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "Players edit their own name" on public.profiles;
create policy "Players edit their own name" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Players may read their profile and change only their name; the username is fixed.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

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

revoke all on public.player_state from anon;
grant select, insert, update on public.player_state to authenticated;

-- 3. Gives the signed-in player their profile, creating it with a fresh unique
--    username (Miner + 5 digits, more digits if those run out) the first time.
create or replace function public.claim_profile()
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  result public.profiles;
  digits int := 5;
  tries int := 0;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into result from public.profiles where id = me;
  if found then
    return result;
  end if;
  loop
    begin
      insert into public.profiles (id, username)
      values (me, 'Miner' || lpad(floor(random() * power(10, digits))::int::text, digits, '0'))
      returning * into result;
      return result;
    exception when unique_violation then
      -- made at the same moment by another call: use that one
      select * into result from public.profiles where id = me;
      if found then
        return result;
      end if;
      tries := tries + 1;
      if tries % 20 = 0 then
        digits := digits + 1;
      end if;
    end;
  end loop;
end;
$$;

revoke execute on function public.claim_profile() from public, anon;
grant execute on function public.claim_profile() to authenticated;

-- 4. "Delete my data" in Settings (Google Play requires it): deletes the player's
--    account; their profile and save go with it (on delete cascade).
create or replace function public.delete_me()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
