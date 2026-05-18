/**
 * Emma 后台 · 控制 phase + 看第二轮各组生存分 + 生成 50 年后故事
 */
import { useEffect, useState } from 'react';
import { supabase, SESSION_ID, ADMIN_PASSWORD } from '../lib/supabase';
import { computeSurvival } from '../lib/survival';
import type { Candidate } from '../lib/candidates';

interface Participant {
  id: string;
  display_name: string;
  group_id: number;
  is_group_leader: boolean;
}
interface GroupVote {
  group_id: number;
  candidate_ids: string[];
}
interface GroupStory {
  group_id: number;
  story_text: string;
}

type Phase = 'entry' | 'round1' | 'round1_results' | 'round2' | 'round2_results' | 'done';
const PHASES: Phase[] = ['entry', 'round1', 'round1_results', 'round2', 'round2_results', 'done'];
const PHASE_LABEL: Record<Phase, string> = {
  entry: '入场',
  round1: '第一轮投票',
  round1_results: '第一轮揭晓',
  round2: '第二轮讨论',
  round2_results: '第二轮揭晓',
  done: '结束',
};

export default function Admin() {
  const [pwd, setPwd] = useState('');
  const [authed, setAuthed] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [round1Count, setRound1Count] = useState(0);
  const [groupVotes, setGroupVotes] = useState<GroupVote[]>([]);
  const [stories, setStories] = useState<Record<number, string>>({});
  const [phase, setPhase] = useState<Phase>('entry');
  const [llmEnabled, setLlmEnabled] = useState(true);
  const [busyGroup, setBusyGroup] = useState<number | null>(null);
  const [storyError, setStoryError] = useState<string | null>(null);

  useEffect(() => {
    if (!authed) return;
    const refresh = async () => {
      const [p, c, v, gv, gs, s] = await Promise.all([
        supabase.from('participants').select('*').eq('session_id', SESSION_ID),
        supabase.from('candidates').select('*').eq('session_id', SESSION_ID).order('display_order'),
        supabase.from('votes').select('id', { count: 'exact', head: true })
          .eq('session_id', SESSION_ID).eq('round', 1),
        supabase.from('group_votes').select('group_id, candidate_ids').eq('session_id', SESSION_ID),
        supabase.from('group_stories').select('group_id, story_text').eq('session_id', SESSION_ID),
        supabase.from('sessions').select('current_phase, llm_enabled').eq('id', SESSION_ID).single(),
      ]);
      setParticipants((p.data as Participant[]) || []);
      setCandidates((c.data as Candidate[]) || []);
      setRound1Count(v.count || 0);
      setGroupVotes((gv.data as GroupVote[]) || []);
      const storyMap: Record<number, string> = {};
      for (const row of (gs.data as GroupStory[]) || []) storyMap[row.group_id] = row.story_text;
      setStories(storyMap);
      setPhase((s.data?.current_phase as Phase) || 'entry');
      setLlmEnabled((s.data as any)?.llm_enabled ?? true);
    };
    refresh();
    const ch = supabase.channel('admin')
      .on('postgres_changes', { event: '*', schema: 'public' }, refresh)
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [authed]);

  async function setPhaseRemote(p: Phase) {
    await supabase.from('sessions').update({ current_phase: p }).eq('id', SESSION_ID);
    setPhase(p);
  }
  async function toggleLlm() {
    const next = !llmEnabled;
    if (!next && !confirm('确定关闭 50 年后故事功能？')) return;
    await supabase.from('sessions').update({ llm_enabled: next }).eq('id', SESSION_ID);
    setLlmEnabled(next);
  }
  async function generateStory(gid: number) {
    setBusyGroup(gid);
    setStoryError(null);
    try {
      const resp = await fetch('/api/future-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: SESSION_ID, group_id: gid }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStoryError(`第 ${gid} 组:${data.error || '生成失败'}`);
      } else {
        setStories((m) => ({ ...m, [gid]: data.story }));
      }
    } catch (e: any) {
      setStoryError('调用失败——本地 npm run dev 不跑 serverless 函数,需部署 Vercel 后或用 vercel dev 才能生成。');
    } finally {
      setBusyGroup(null);
    }
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-ark-card p-6 rounded-xl space-y-4 w-80">
          <h1 className="text-xl font-bold">管理员</h1>
          <input
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            placeholder="管理员密码"
            className="w-full px-4 py-2 bg-ark-bg rounded-lg outline-none"
          />
          <button
            onClick={() => setAuthed(pwd === ADMIN_PASSWORD)}
            className="w-full py-2 bg-ark-accent text-white rounded-lg"
          >
            进入
          </button>
        </div>
      </div>
    );
  }

  const candName = (id: string) => candidates.find((c) => c.id === id)?.name || id;
  const groupResults = [1, 2, 3, 4, 5, 6]
    .map((gid) => {
      const gv = groupVotes.find((g) => g.group_id === gid);
      return { gid, gv, survival: gv ? computeSurvival(gv.candidate_ids) : null };
    })
    .sort((a, b) => (b.survival?.survival ?? -1) - (a.survival?.survival ?? -1));

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-ark-accent">Emma 后台</h1>
          <button
            onClick={() => window.open('/big-screen', '_blank', 'noopener')}
            className="px-4 py-2 bg-ark-accent text-white rounded-lg text-sm"
          >
            打开大屏 ↗
          </button>
        </div>

        {/* Phase 控制 */}
        <div className="bg-ark-card rounded-xl p-4">
          <div className="text-sm text-ark-dim mb-2">
            当前阶段：<span className="text-ark-accent font-bold">{PHASE_LABEL[phase]}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PHASES.map((p) => (
              <button
                key={p}
                onClick={() => setPhaseRemote(p)}
                className={`px-3 py-1 rounded text-sm ${
                  phase === p ? 'bg-ark-accent text-white' : 'bg-ark-bg text-ark-dim'
                }`}
              >
                {PHASE_LABEL[p]}
              </button>
            ))}
          </div>
        </div>

        {/* 统计 */}
        <div className="grid grid-cols-3 gap-4">
          <Stat label="参与者" value={participants.length} />
          <Stat label="第一轮已投" value={round1Count} />
          <Stat label="小组已提交" value={`${groupVotes.length} / 6`} />
        </div>

        {/* LLM 控制 */}
        <div className="bg-ark-card rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="font-bold">50 年后故事 · LLM 开关</div>
            <div className="text-xs text-ark-dim mt-1">关闭后无法生成各组的 50 年后故事(模型 Sonnet 4.6)</div>
          </div>
          <button
            onClick={toggleLlm}
            className={`px-6 py-3 rounded-lg font-bold ${
              llmEnabled ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
            }`}
          >
            {llmEnabled ? '✓ 开启中' : '✗ 已关闭'}
          </button>
        </div>

        {storyError && (
          <div className="bg-red-900/40 border border-red-700 rounded-lg p-3 text-sm text-red-300">
            {storyError}
          </div>
        )}

        {/* 第二轮:各组生存分 + 50 年后故事 */}
        <div className="bg-ark-card rounded-xl p-4">
          <h2 className="text-lg font-bold mb-3">第二轮 · 各组存活概率 + 50 年后故事</h2>
          <div className="space-y-3">
            {groupResults.map(({ gid, gv, survival }) => (
              <div key={gid} className="bg-ark-bg rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold">第 {gid} 组</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xl font-bold text-ark-accent">
                      {survival ? `${(survival.survival * 100).toFixed(0)}%` : '未提交'}
                    </span>
                    {gv && (
                      <button
                        onClick={() => generateStory(gid)}
                        disabled={busyGroup === gid || !llmEnabled}
                        className="px-3 py-1 rounded text-xs bg-ark-accent text-white disabled:opacity-40"
                      >
                        {busyGroup === gid
                          ? '生成中…'
                          : stories[gid]
                          ? '重新生成故事'
                          : '生成 50 年后故事'}
                      </button>
                    )}
                  </div>
                </div>
                {gv && survival && (
                  <div className="text-xs text-ark-dim mt-1">
                    {gv.candidate_ids.map(candName).join('、')}
                    <span className="ml-2">
                      ｜阶段一 {(survival.stage1 * 100).toFixed(0)}% · 阶段二{' '}
                      {(survival.stage2 * 100).toFixed(0)}% · 期望后代 {survival.children.toFixed(1)}
                    </span>
                  </div>
                )}
                {stories[gid] && (
                  <p className="text-sm leading-relaxed mt-2 bg-ark-card rounded p-3 whitespace-pre-wrap">
                    {stories[gid]}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-ark-card rounded-xl p-4 text-center">
      <div className="text-3xl font-bold text-ark-accent">{value}</div>
      <div className="text-xs text-ark-dim mt-1">{label}</div>
    </div>
  );
}
