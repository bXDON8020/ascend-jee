-- SOPAN v10 Public Multi-Exam Platform Schema (Supabase PostgreSQL + RLS + Grants + Realtime)
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run

-- 1. Public Student Profiles & Leaderboard Stats
create table if not exists public.sopan_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Aspirant',
  avatar text not null default '',
  avatar_photo text default '',
  exam_id text not null default 'jee-main',
  exam_name text not null default 'JEE Main',
  state text not null default 'All India',
  district text not null default 'General',
  xp integer not null default 500,
  coins integer not null default 100,
  streak integer not null default 0,
  study_seconds integer not null default 0,
  rank_name text not null default 'Iron III',
  active_banner text not null default 'bn-1',
  updated_at timestamptz not null default now()
);

alter table public.sopan_profiles
  add column if not exists study_seconds integer not null default 0;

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

-- 2. Private Cloud Progress Sync
create table if not exists public.sopan_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.sopan_progress enable row level security;

drop policy if exists "Users read own progress" on public.sopan_progress;
create policy "Users read own progress"
on public.sopan_progress for select using (auth.uid() = user_id);

drop policy if exists "Users insert own progress" on public.sopan_progress;
create policy "Users insert own progress"
on public.sopan_progress for insert with check (auth.uid() = user_id);

drop policy if exists "Users update own progress" on public.sopan_progress;
create policy "Users update own progress"
on public.sopan_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users delete own progress" on public.sopan_progress;
create policy "Users delete own progress"
on public.sopan_progress for delete using (auth.uid() = user_id);

-- 3. User Feedback, Bug Reports & Contact Messages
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
create policy "Anyone can submit feedback"
on public.sopan_feedback for insert with check (true);

-- Explicit Data API grants (fixes "permission denied for table sopan_progress")
grant usage on schema public to anon, authenticated;
grant select on public.sopan_profiles to anon, authenticated;
grant insert, update, delete on public.sopan_profiles to authenticated;
grant select, insert, update, delete on public.sopan_progress to authenticated;
grant insert on public.sopan_feedback to anon, authenticated;

-- Enable Realtime on Progress & Profiles
do $$
declare
  tbl text;
begin
  foreach tbl in array array['sopan_progress', 'sopan_profiles'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
