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

-- 5. Weekly leaderboard: mines cleared this week (weeks start on Monday).
--    Players never touch the table directly: they send their own count with
--    submit_week_score() and read the top 10 with week_leaderboard().
create table if not exists public.weekly_scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null,
  levels int not null default 0 check (levels between 0 and 3000),
  title text check (title is null or char_length(title) <= 30),
  crown boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index if not exists weekly_scores_week_levels on public.weekly_scores (week, levels desc);
alter table public.weekly_scores enable row level security;
revoke all on public.weekly_scores from anon, authenticated;

create or replace function public.submit_week_score(p_week date, p_levels int, p_title text default null, p_crown boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  -- only this week (a day either side for time zones), and a sane count
  if p_week < current_date - 8 or p_week > current_date + 1 or p_levels < 0 or p_levels > 3000 then
    return;
  end if;
  insert into public.weekly_scores (user_id, week, levels, title, crown)
  values (auth.uid(), p_week, p_levels, left(p_title, 30), coalesce(p_crown, false))
  on conflict (user_id, week) do update
    set levels = greatest(public.weekly_scores.levels, excluded.levels),
        title = excluded.title,
        crown = excluded.crown,
        updated_at = now();
end;
$$;

create or replace function public.week_leaderboard(p_week date)
returns table (rank bigint, name text, levels int, title text, crown boolean, me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    -- Only Miner IDs on the board (Hasan 2026-12-10), never a player's own name.
    select s.user_id, p.username as name, s.levels, s.title, s.crown,
           rank() over (order by s.levels desc, s.updated_at asc) as rnk
    from public.weekly_scores s
    join public.profiles p on p.id = s.user_id
    where s.week = p_week and s.levels > 0
  )
  select rnk, name, levels, title, crown, user_id = auth.uid()
  from ranked
  where rnk <= 10 or user_id = auth.uid()
  order by rnk
  limit 11;
$$;

revoke execute on function public.submit_week_score(date, int, text, boolean) from public, anon;
grant execute on function public.submit_week_score(date, int, text, boolean) to authenticated;
revoke execute on function public.week_leaderboard(date) from public, anon;
grant execute on function public.week_leaderboard(date) to authenticated;

-- ---------- Referral bonus (2026-12-15) ----------
-- A new player types a friend's Miner ID. Once the new player has cleared
-- level 1, the friend collects 150 gold and 3 diamonds the next time they open
-- the game. Each player can be invited once, never by themselves, and an
-- inviter is paid for at most 20 friends.
create table if not exists public.referrals (
  friend_id uuid primary key references auth.users (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  ready boolean not null default false, -- the friend has cleared level 1
  paid boolean not null default false,  -- the inviter has collected
  created_at timestamptz not null default now()
);
create index if not exists referrals_inviter on public.referrals (inviter_id) where ready and not paid;
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;

-- The new player enters a code. Returns 'ok', 'self', 'unknown' or 'used'.
create or replace function public.use_referral(p_code text, p_ready boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter uuid;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select id into inviter from public.profiles where lower(username) = lower(trim(p_code));
  if inviter is null then
    return 'unknown';
  end if;
  if inviter = auth.uid() then
    return 'self';
  end if;
  if exists (select 1 from public.referrals where friend_id = auth.uid()) then
    return 'used';
  end if;
  insert into public.referrals (friend_id, inviter_id, ready) values (auth.uid(), inviter, coalesce(p_ready, false));
  return 'ok';
end;
$$;

-- The new player has cleared level 1: their inviter can now be paid.
create or replace function public.referral_ready()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.referrals set ready = true where friend_id = auth.uid();
$$;

-- The inviter collects: returns how many friends to pay for now (at most 20 ever).
create or replace function public.collect_referrals()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  done int;
  n int;
begin
  if auth.uid() is null then
    return 0;
  end if;
  select count(*) into done from public.referrals where inviter_id = auth.uid() and paid;
  with due as (
    select friend_id from public.referrals
    where inviter_id = auth.uid() and ready and not paid
    order by created_at
    limit greatest(0, 20 - done)
  )
  update public.referrals r set paid = true from due where r.friend_id = due.friend_id;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.use_referral(text, boolean) from public, anon;
grant execute on function public.use_referral(text, boolean) to authenticated;
revoke execute on function public.referral_ready() from public, anon;
grant execute on function public.referral_ready() to authenticated;
revoke execute on function public.collect_referrals() from public, anon;
grant execute on function public.collect_referrals() to authenticated;
