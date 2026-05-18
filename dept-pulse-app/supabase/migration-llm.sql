-- ============================================================
-- Migration · 增加 LLM 50 年后故事功能
-- 在 Supabase SQL Editor 执行（不会影响现有数据）
-- ============================================================

-- 1. sessions 表加 llm_enabled 开关（默认开启，Emma 一键关闭用）
alter table sessions add column if not exists llm_enabled boolean default true;

-- 2. future_stories 表：每次生成的故事都存这里
create table if not exists future_stories (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete cascade,
  participant_id uuid references participants(id) on delete cascade,
  candidate_ids text[] not null,
  story_text text not null,
  model text default 'claude-haiku-4-5',
  attempt_no int not null,                   -- 第几次尝试（1/2/3）
  created_at timestamptz default now()
);

create index if not exists idx_future_stories_participant
  on future_stories(session_id, participant_id);

alter table future_stories enable row level security;
create policy "open access" on future_stories for all using (true) with check (true);
alter publication supabase_realtime add table future_stories;
