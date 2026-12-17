-- SOPAN v13 Public Multi-Exam Platform Schema (Supabase PostgreSQL + RLS + Grants + Realtime)
-- 100% additive & idempotent — preserves ALL existing user data.

-- 1. Public Student Profiles, College, Referral Code & Public Statistics
create table if not exists public.sopan_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Aspirant',
  college_name text not null default '',
  referral_code text not null default '',
  avatar text not null default '',
  avatar_photo text default '',
  exam_id text not null default 'jee-main',
  exam_name text not null default 'JEE Main',
  state text not null default 'All India',
  district text not null default 'General',
  xp integer not null default 500,
  level integer not null default 1,
  player_xp integer not null default 0,
  coins integer not null default 100,
  streak integer not null default 0,
  study_seconds integer not null default 0,
  rank_name text not null default 'Iron 2',
  active_banner text not null default 'bn-1',
  stats_summary jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.sopan_profiles add column if not exists study_seconds integer not null default 0;
alter table public.sopan_profiles add column if not exists level integer not null default 1;
alter table public.sopan_profiles add column if not exists player_xp integer not null default 0;
alter table public.sopan_profiles add column if not exists stats_summary jsonb not null default '{}'::jsonb;
alter table public.sopan_profiles add column if not exists college_name text not null default '';
alter table public.sopan_profiles add column if not exists referral_code text not null default '';

alter table public.sopan_profiles enable row level security;

drop policy if exists "Anyone can view profiles for leaderboard" on public.sopan_profiles;
create policy "Anyone can view profiles for leaderboard"
on public.sopan_profiles for select using (true);

drop policy if exists "Users insert own profile" on public.sopan_profiles;
create policy "Users insert own profile"
on public.sopan_profiles for insert with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.sopan_profiles;
create policy "Users update own profile"
on public.sopan_profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own profile" on public.sopan_profiles;
create policy "Users delete own profile"
on public.sopan_profiles for delete using (auth.uid() = user_id);

-- 2. Private Cloud Progress Sync + Cloud Undo Snapshot
create table if not exists public.sopan_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  undo_data jsonb default null,
  updated_at timestamptz not null default now()
);

alter table public.sopan_progress add column if not exists undo_data jsonb default null;
alter table public.sopan_progress enable row level security;

drop policy if exists "Users read own progress" on public.sopan_progress;
create policy "Users read own progress" on public.sopan_progress for select using (auth.uid() = user_id);
drop policy if exists "Users insert own progress" on public.sopan_progress;
create policy "Users insert own progress" on public.sopan_progress for insert with check (auth.uid() = user_id);
drop policy if exists "Users update own progress" on public.sopan_progress;
create policy "Users update own progress" on public.sopan_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own progress" on public.sopan_progress;
create policy "Users delete own progress" on public.sopan_progress for delete using (auth.uid() = user_id);

-- 3. Peer-to-Peer Friendships & Co-op Study Streaks
create table if not exists public.sopan_friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  requester_name text not null default 'Aspirant',
  addressee_name text not null default 'Aspirant',
  status text not null default 'pending', -- 'pending' | 'accepted' | 'declined'
  coop_streak integer not null default 0,
  coop_goal_title text not null default 'Combined 10h Focus This Week',
  coop_goal_target_sec integer not null default 36000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id)
);

alter table public.sopan_friendships enable row level security;

drop policy if exists "Users read own friendships" on public.sopan_friendships;
create policy "Users read own friendships"
on public.sopan_friendships for select using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users send friend requests" on public.sopan_friendships;
create policy "Users send friend requests"
on public.sopan_friendships for insert with check (auth.uid() = requester_id);

drop policy if exists "Participants update friendship" on public.sopan_friendships;
create policy "Participants update friendship"
on public.sopan_friendships for update using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Participants delete friendship" on public.sopan_friendships;
create policy "Participants delete friendship"
on public.sopan_friendships for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- 4. Direct Peer-to-Peer Study Challenges
create table if not exists public.sopan_challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references auth.users(id) on delete cascade,
  opponent_id uuid not null references auth.users(id) on delete cascade,
  challenger_name text not null default 'Aspirant',
  opponent_name text not null default 'Friend',
  challenge_type text not null default 'questions', -- 'questions' | 'focus_min' | 'accuracy'
  title text not null,
  target_value integer not null default 20,
  challenger_progress integer not null default 0,
  opponent_progress integer not null default 0,
  reward_coins integer not null default 80,
  status text not null default 'pending', -- 'pending' | 'active' | 'completed' | 'declined'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sopan_challenges enable row level security;

drop policy if exists "Participants read challenges" on public.sopan_challenges;
create policy "Participants read challenges"
on public.sopan_challenges for select using (auth.uid() = challenger_id or auth.uid() = opponent_id);

drop policy if exists "Users create challenges" on public.sopan_challenges;
create policy "Users create challenges"
on public.sopan_challenges for insert with check (auth.uid() = challenger_id);

drop policy if exists "Participants update challenges" on public.sopan_challenges;
create policy "Participants update challenges"
on public.sopan_challenges for update using (auth.uid() = challenger_id or auth.uid() = opponent_id);

-- 5. Referral Rewards Ledger
create table if not exists public.sopan_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_code text not null,
  referred_user_id uuid not null references auth.users(id) on delete cascade,
  referred_name text not null default 'Aspirant',
  created_at timestamptz not null default now(),
  unique (referred_user_id)
);

alter table public.sopan_referrals enable row level security;

drop policy if exists "Users view own referrals" on public.sopan_referrals;
create policy "Users view own referrals" on public.sopan_referrals for select using (true);
drop policy if exists "Users redeem referral once" on public.sopan_referrals;
create policy "Users redeem referral once" on public.sopan_referrals for insert with check (auth.uid() = referred_user_id);

-- 6. Server-Validated Reward Ledger + RPC
create table if not exists public.sopan_reward_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  event_type text not null,
  elo_delta integer not null default 0,
  coin_delta integer not null default 0,
  level_xp_delta integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, event_id)
);

alter table public.sopan_reward_ledger enable row level security;

drop policy if exists "Users read own reward ledger" on public.sopan_reward_ledger;
create policy "Users read own reward ledger" on public.sopan_reward_ledger for select using (auth.uid() = user_id);

create or replace function public.award_study_event(
  p_event_id text,
  p_event_type text,
  p_elo_delta integer,
  p_coin_delta integer,
  p_level_xp_delta integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_elo integer;
  v_coins integer;
  v_pxp integer;
  v_lvl integer;
  v_safe_elo integer := greatest(-100, least(250, coalesce(p_elo_delta, 0)));
  v_safe_coins integer := greatest(-5000, least(1000, coalesce(p_coin_delta, 0)));
  v_safe_pxp integer := greatest(0, least(500, coalesce(p_level_xp_delta, 0)));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.sopan_reward_ledger(user_id, event_id, event_type, elo_delta, coin_delta, level_xp_delta)
  values (v_uid, p_event_id, p_event_type, v_safe_elo, v_safe_coins, v_safe_pxp)
  on conflict (user_id, event_id) do nothing;

  if not found then
    return jsonb_build_object('duplicate', true);
  end if;

  update public.sopan_profiles
  set
    xp = greatest(100, xp + v_safe_elo),
    coins = greatest(0, coins + v_safe_coins),
    player_xp = greatest(0, player_xp + v_safe_pxp),
    level = greatest(1, floor(sqrt(greatest(0, player_xp + v_safe_pxp) / 45.0))::integer + 1),
    updated_at = now()
  where user_id = v_uid
  returning xp, coins, player_xp, level into v_elo, v_coins, v_pxp, v_lvl;

  return jsonb_build_object('duplicate', false, 'elo', v_elo, 'coins', v_coins, 'player_xp', v_pxp, 'level', v_lvl);
end;
$$;

-- 7. User Feedback & Contact
create table if not exists public.sopan_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  sender_name text not null default 'Anonymous',
  exam_name text not null default 'General',
  category text not null default 'Feedback',
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.sopan_feedback enable row level security;
drop policy if exists "Anyone can submit feedback" on public.sopan_feedback;
create policy "Anyone can submit feedback" on public.sopan_feedback for insert with check (true);

-- Explicit Data API grants
grant usage on schema public to anon, authenticated;
grant select on public.sopan_profiles to anon, authenticated;
grant insert, update, delete on public.sopan_profiles to authenticated;
grant select, insert, update, delete on public.sopan_progress to authenticated;
grant select, insert, update, delete on public.sopan_friendships to authenticated;
grant select, insert, update on public.sopan_challenges to authenticated;
grant select, insert on public.sopan_referrals to authenticated;
grant select on public.sopan_reward_ledger to authenticated;
grant execute on function public.award_study_event(text, text, integer, integer, integer) to authenticated;
grant insert on public.sopan_feedback to anon, authenticated;

-- Enable Realtime on Progress, Profiles, Friendships & Challenges
do $$
declare
  tbl text;
begin
  foreach tbl in array array['sopan_progress', 'sopan_profiles', 'sopan_friendships', 'sopan_challenges'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
