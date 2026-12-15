-- SOPAN Public Multi-Exam Platform Schema (Supabase PostgreSQL + RLS + Realtime)
-- Run once in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Public Student Profiles & Leaderboard Stats
create table if not exists public.sopan_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Aspirant',
  avatar text not null default '🎯',
  avatar_photo text default '',
  exam_id text not null default 'jee-main',
  exam_name text not null default 'JEE Main',
  state text not null default 'All India',
  district text not null default 'General',
  xp integer not null default 0,
  study_seconds bigint not null default 0,
  coins integer not null default 0,
  streak integer not null default 0,
  rank_name text not null default 'Initiate',
  active_banner text not null default 'emerald',
  updated_at timestamptz not null default now()
);

alter table public.sopan_profiles add column if not exists study_seconds bigint not null default 0;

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

-- 2. Private Cloud Progress Sync (Auto-synced seamlessly)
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

-- 3. Community Feed (Verified Progress Cards + Discussions)
create table if not exists public.sopan_feed_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_avatar text not null default '🎯',
  exam_name text not null default 'JEE Main',
  post_type text not null default 'discussion',
  caption text not null default '',
  card_payload jsonb default null,
  likes_count integer not null default 0,
  liked_by jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.sopan_feed_posts enable row level security;

drop policy if exists "Public read feed posts" on public.sopan_feed_posts;
create policy "Public read feed posts"
on public.sopan_feed_posts for select using (true);

drop policy if exists "Authenticated create feed posts" on public.sopan_feed_posts;
create policy "Authenticated create feed posts"
on public.sopan_feed_posts for insert with check (auth.uid() = user_id);

drop policy if exists "Authenticated update likes on feed" on public.sopan_feed_posts;
create policy "Authenticated update likes on feed"
on public.sopan_feed_posts for update using (auth.uid() is not null);

drop policy if exists "Users delete own feed posts" on public.sopan_feed_posts;
create policy "Users delete own feed posts"
on public.sopan_feed_posts for delete using (auth.uid() = user_id);

-- 4. Community Feed Comments
create table if not exists public.sopan_feed_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.sopan_feed_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.sopan_feed_comments enable row level security;

drop policy if exists "Public read feed comments" on public.sopan_feed_comments;
create policy "Public read feed comments"
on public.sopan_feed_comments for select using (true);

drop policy if exists "Authenticated insert feed comments" on public.sopan_feed_comments;
create policy "Authenticated insert feed comments"
on public.sopan_feed_comments for insert with check (auth.uid() = user_id);

drop policy if exists "Users delete own comments" on public.sopan_feed_comments;
create policy "Users delete own comments"
on public.sopan_feed_comments for delete using (auth.uid() = user_id);

-- 5. Live 1v1 Battlegrounds
create table if not exists public.sopan_battles (
  room_code text primary key,
  exam_name text not null default 'JEE Main',
  subject text not null default 'Mixed',
  target_q integer not null default 10,
  host_id uuid references auth.users(id) on delete set null,
  host_name text not null,
  host_score integer not null default 0,
  host_done integer not null default 0,
  guest_id uuid references auth.users(id) on delete set null,
  guest_name text default null,
  guest_score integer not null default 0,
  guest_done integer not null default 0,
  status text not null default 'waiting',
  created_at timestamptz not null default now()
);

alter table public.sopan_battles enable row level security;

drop policy if exists "Anyone can view battle rooms" on public.sopan_battles;
create policy "Anyone can view battle rooms"
on public.sopan_battles for select using (true);

drop policy if exists "Authenticated create battle rooms" on public.sopan_battles;
create policy "Authenticated create battle rooms"
on public.sopan_battles for insert with check (auth.uid() is not null);

drop policy if exists "Authenticated update battle rooms" on public.sopan_battles;
create policy "Authenticated update battle rooms"
on public.sopan_battles for update using (auth.uid() is not null);

-- Enable Realtime on Progress, Feed & Battles
do $$
declare
  tbl text;
begin
  foreach tbl in array array['sopan_progress', 'sopan_feed_posts', 'sopan_battles', 'sopan_profiles'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- 6. User Feedback & Bug Reports (Anyone can submit; only project owner reads in Supabase Dashboard)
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
