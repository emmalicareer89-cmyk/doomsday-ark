-- ============================================================
-- Migration · 50 年后故事改为「小组维度」
-- 在 Supabase Console > SQL Editor 执行(不影响现有数据)
-- ============================================================

create table if not exists group_stories (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete cascade,
  group_id int not null check (group_id between 1 and 6),
  candidate_ids text[] not null,
  story_text text not null,
  survival_pct int,                          -- 生成时的存活概率快照
  model text,
  created_at timestamptz default now(),
  unique(session_id, group_id)               -- 每组一个故事,重新生成则覆盖
);

alter table group_stories enable row level security;
create policy "open access" on group_stories for all using (true) with check (true);
alter publication supabase_realtime add table group_stories;
