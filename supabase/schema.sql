-- ============================================================
-- Dept Pulse App · Database Schema
-- 在 Supabase Console > SQL Editor 执行
-- ============================================================

-- 会话（可复用，每次例会一个 session）
create table sessions (
  id text primary key,                       -- 例: '2026-05-18-q2'
  title text not null,
  template text not null,                    -- 'doomsday-ark' | 'robinhood' | 'journey-west' ...
  created_at timestamptz default now(),
  current_phase text default 'entry'         -- entry | round1 | round1_results | round2 | round2_results | persona | done
);

-- 参与者（30 个员工）
create table participants (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete cascade,
  display_name text not null,
  group_id int not null check (group_id between 1 and 6),
  is_group_leader boolean default false,     -- 第二轮代填人
  joined_at timestamptz default now(),
  unique(session_id, display_name)
);

-- 投票（个人，第一轮 + 第二轮个人重投都进这里）
create table votes (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete cascade,
  participant_id uuid references participants(id) on delete cascade,
  round int not null check (round in (1, 2)),
  candidate_ids text[] not null,             -- 选中的 6 个候选人 id
  submitted_at timestamptz default now(),
  unique(participant_id, round)              -- 每人每轮只能提交一次
);

-- 小组共识投票（第二轮，每组只一条）
create table group_votes (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete cascade,
  group_id int not null check (group_id between 1 and 6),
  candidate_ids text[] not null,
  submitted_by uuid references participants(id),  -- 谁代填的
  submitted_at timestamptz default now(),
  unique(session_id, group_id)
);

-- 候选人评分表（每个 session 可以有自己的人物集，方便后续换 template）
create table candidates (
  id text primary key,                       -- 'lin', 'wu', 'mi', 'chen', ...
  session_id text references sessions(id) on delete cascade,
  name text not null,
  age int,
  role text,                                 -- '前 AI 安全研究员'
  highlight text,                            -- 亮点
  drawback text,                             -- 减分项
  slots_taken int default 1,                 -- 占名额数（双胞胎 = 2，陈姐+女儿 = 2）
  -- 5 维评分
  rationality int default 0,
  humanity int default 0,
  future int default 0,
  reality int default 0,
  meaning int default 0,
  display_order int default 0,
  unique(session_id, id)
);

-- 索引
create index idx_votes_session_round on votes(session_id, round);
create index idx_group_votes_session on group_votes(session_id);
create index idx_participants_group on participants(session_id, group_id);

-- RLS（开放读写——这是部门内部工具，不做严格鉴权）
alter table sessions enable row level security;
alter table participants enable row level security;
alter table votes enable row level security;
alter table group_votes enable row level security;
alter table candidates enable row level security;

create policy "open access" on sessions for all using (true) with check (true);
create policy "open access" on participants for all using (true) with check (true);
create policy "open access" on votes for all using (true) with check (true);
create policy "open access" on group_votes for all using (true) with check (true);
create policy "open access" on candidates for all using (true) with check (true);

-- 实时订阅
alter publication supabase_realtime add table votes;
alter publication supabase_realtime add table group_votes;
alter publication supabase_realtime add table sessions;
