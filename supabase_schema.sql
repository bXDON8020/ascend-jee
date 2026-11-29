-- ASCEND Cloud Sync Schema (Reuses existing public.jee_quest_progress safely)
-- Run in Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.jee_quest_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.jee_quest_progress enable row level security;

drop policy if exists "Users can read their own JEE Quest progress" on public.jee_quest_progress;
create policy "Users can read their own JEE Quest progress"
on public.jee_quest_progress for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own JEE Quest progress" on public.jee_quest_progress;
create policy "Users can insert their own JEE Quest progress"
on public.jee_quest_progress for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own JEE Quest progress" on public.jee_quest_progress;
create policy "Users can update their own JEE Quest progress"
on public.jee_quest_progress for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Optional: enable live cross-device updates via Supabase Realtime
-- (Or enable jee_quest_progress in Dashboard -> Database -> Publications -> supabase_realtime)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'jee_quest_progress'
  ) then
    alter publication supabase_realtime add table public.jee_quest_progress;
  end if;
end $$;
