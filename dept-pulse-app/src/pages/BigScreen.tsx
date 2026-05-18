/**
 * BigScreen · 投影专用
 *
 * 第一轮 3 屏:英雄统计 → 画像分布 → 五维五边形点云
 * 第二轮 1 屏:6 组存活概率排名(最低分在前,依次揭晓)
 *
 * 跟随 sessions.current_phase 自动切;← → 手动切;A 回自动;F 全屏。
 */
import { useEffect, useState } from 'react';
import { supabase, SESSION_ID } from '../lib/supabase';
import { ResultsChart } from '../components/ResultsChart';
import {
  computeVector, matchPersona, ZERO_VECTOR, PERSONAS,
  projectToPentagon, PENTAGON_VERTICES,
} from '../lib/personas';
import type { DimensionVector, PersonaId } from '../lib/personas';
import type { Candidate } from '../lib/candidates';
import { computeSurvival } from '../lib/survival';

type View = 'waiting' | 'r1-heroes' | 'r1-personas' | 'r1-pentagon' | 'r2-survival';
const VIEWS: View[] = ['waiting', 'r1-heroes', 'r1-personas', 'r1-pentagon', 'r2-survival'];
const PHASE_TO_VIEW: Record<string, View> = {
  entry: 'waiting',
  round1: 'waiting',
  round1_results: 'r1-heroes',
  round2: 'waiting',
  round2_results: 'r2-survival',
  done: 'r2-survival',
};

interface GroupVote { group_id: number; candidate_ids: string[]; }
interface GroupStory { group_id: number; story_text: string; }

function deptMean(votes: string[][], candidates: Candidate[]): DimensionVector {
  const m: DimensionVector = { ...ZERO_VECTOR };
  if (!votes.length) return m;
  for (const v of votes) {
    const x = computeVector(v, candidates);
    m.rationality += x.rationality; m.humanity += x.humanity;
    m.future += x.future; m.reality += x.reality; m.meaning += x.meaning;
  }
  const n = votes.length;
  m.rationality /= n; m.humanity /= n; m.future /= n; m.reality /= n; m.meaning /= n;
  return m;
}

export default function BigScreen() {
  const [view, setView] = useState<View>('waiting');
  const [manualOverride, setManualOverride] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [round1, setRound1] = useState<string[][]>([]);
  const [groupVotes, setGroupVotes] = useState<GroupVote[]>([]);
  const [groupStories, setGroupStories] = useState<GroupStory[]>([]);
  const [participantCount, setParticipantCount] = useState(0);

  useEffect(() => {
    const refresh = async () => {
      const [c, r1, gv, gs, p, s] = await Promise.all([
        supabase.from('candidates').select('*').eq('session_id', SESSION_ID).order('display_order'),
        supabase.from('votes').select('candidate_ids').eq('session_id', SESSION_ID).eq('round', 1),
        supabase.from('group_votes').select('group_id, candidate_ids').eq('session_id', SESSION_ID).order('group_id'),
        supabase.from('group_stories').select('group_id, story_text').eq('session_id', SESSION_ID),
        supabase.from('participants').select('id', { count: 'exact', head: true }).eq('session_id', SESSION_ID),
        supabase.from('sessions').select('current_phase').eq('id', SESSION_ID).single(),
      ]);
      setCandidates((c.data as Candidate[]) || []);
      setRound1(((r1.data as { candidate_ids: string[] }[]) || []).map((x) => x.candidate_ids));
      setGroupVotes((gv.data as GroupVote[]) || []);
      setGroupStories((gs.data as GroupStory[]) || []);
      setParticipantCount(p.count || 0);
      if (!manualOverride) {
        const phase = (s.data?.current_phase as string) || 'entry';
        setView(PHASE_TO_VIEW[phase] || 'waiting');
      }
    };
    refresh();
    const ch = supabase.channel('big-screen')
      .on('postgres_changes', { event: '*', schema: 'public' }, refresh)
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [manualOverride]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        setView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]);
        setManualOverride(true);
      } else if (e.key === 'ArrowLeft') {
        setView(VIEWS[(VIEWS.indexOf(view) - 1 + VIEWS.length) % VIEWS.length]);
        setManualOverride(true);
      } else if (e.key === 'a' || e.key === 'A') {
        setManualOverride(false);
      } else if (e.key === 'f' || e.key === 'F') {
        document.documentElement.requestFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  return (
    <div className="min-h-screen bg-ark-bg text-ark-text p-12">
      <div className="fixed top-2 right-2 text-xs text-ark-dim opacity-30">
        ← → 切换 · A 自动跟随 · F 全屏 · 当前: {view}
        {manualOverride && <span className="text-ark-accent ml-2">手动</span>}
      </div>

      {view === 'waiting' && (
        <WaitingView count={participantCount} r1={round1.length} groups={groupVotes.length} />
      )}
      {view === 'r1-heroes' && <HeroesView candidates={candidates} votes={round1} />}
      {view === 'r1-personas' && <PersonasView candidates={candidates} votes={round1} />}
      {view === 'r1-pentagon' && <PentagonView candidates={candidates} votes={round1} />}
      {view === 'r2-survival' && (
        <SurvivalView candidates={candidates} groupVotes={groupVotes} groupStories={groupStories} />
      )}
    </div>
  );
}

function WaitingView({ count, r1, groups }: { count: number; r1: number; groups: number }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] gap-8">
      <h1 className="text-9xl font-bold text-ark-accent">末日方舟</h1>
      <div className="text-3xl text-ark-dim">2026 Q2 数字化部例会</div>
      <div className="grid grid-cols-3 gap-12 mt-12">
        <BigStat label="已加入" value={count} />
        <BigStat label="第一轮已投" value={r1} />
        <BigStat label="小组已提交" value={`${groups} / 6`} />
      </div>
    </div>
  );
}

function BigStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="text-center">
      <div className="text-8xl font-bold text-ark-accent">{value}</div>
      <div className="text-xl text-ark-dim mt-2">{label}</div>
    </div>
  );
}

function HeroesView({ candidates, votes }: { candidates: Candidate[]; votes: string[][] }) {
  return (
    <div>
      <h1 className="text-6xl font-bold text-center text-ark-accent mb-2">第一轮 · 部门选了谁上船</h1>
      <p className="text-xl text-center text-ark-dim mb-8">{votes.length} 人已投票</p>
      <div className="h-[70vh]">
        <ResultsChart candidates={candidates} votes={votes} />
      </div>
    </div>
  );
}

function PersonasView({ candidates, votes }: { candidates: Candidate[]; votes: string[][] }) {
  const mean = deptMean(votes, candidates);
  const counts: Record<string, number> = {};
  for (const v of votes) {
    const id = matchPersona(v, candidates, mean).persona.id;
    counts[id] = (counts[id] || 0) + 1;
  }
  const sorted = Object.entries(counts)
    .map(([id, n]) => ({ persona: PERSONAS[id as PersonaId], n }))
    .sort((a, b) => b.n - a.n);
  const max = Math.max(...sorted.map((x) => x.n), 1);

  return (
    <div>
      <h1 className="text-5xl font-bold text-center text-ark-accent mb-2">部门画像分布</h1>
      <p className="text-center text-ark-dim text-lg mb-10">我们这个部门,是这样一群人</p>
      <div className="space-y-4 max-w-5xl mx-auto">
        {sorted.map(({ persona, n }) => (
          <div key={persona.id} className="bg-ark-card rounded-2xl p-6 flex items-center gap-6">
            <div className="text-7xl font-bold w-24 text-right" style={{ color: persona.color }}>{n}</div>
            <div className="flex-1">
              <div className="text-3xl font-bold" style={{ color: persona.color }}>{persona.name}</div>
              <div className="text-sm text-ark-dim">{persona.tagline}</div>
              <div className="mt-2 bg-ark-bg rounded-full h-3 overflow-hidden">
                <div className="h-full rounded-full"
                  style={{ width: `${(n / max) * 100}%`, background: persona.color }} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PentagonView({ candidates, votes }: { candidates: Candidate[]; votes: string[][] }) {
  const mean = deptMean(votes, candidates);
  const cx = 350;
  const cy = 340;
  const R = 250;
  const verts = PENTAGON_VERTICES.map((v) => ({
    ...v, sx: cx + v.x * R, sy: cy + v.y * R,
  }));
  const dots = votes.map((vote) => {
    const vec = computeVector(vote, candidates);
    const persona = matchPersona(vote, candidates, mean).persona;
    const p = projectToPentagon(vec);
    return { sx: cx + p.x * R, sy: cy + p.y * R, color: persona.color };
  });

  return (
    <div>
      <h1 className="text-5xl font-bold text-center text-ark-accent mb-2">部门的灵魂地图</h1>
      <p className="text-center text-ark-dim text-lg mb-4">
        每个点是一个人——离哪个角近,就偏哪一维;聚在正中心的,是不选边的赌徒
      </p>
      <svg viewBox="0 0 700 700" className="w-full h-[72vh]">
        {verts.map((p) => (
          <line key={`l${p.dim}`} x1={cx} y1={cy} x2={p.sx} y2={p.sy}
            stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        ))}
        <polygon
          points={verts.map((p) => `${p.sx},${p.sy}`).join(' ')}
          fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.22)" strokeWidth="2"
        />
        {verts.map((p) => (
          <text key={`t${p.dim}`}
            x={cx + p.x * R * 1.13} y={cy + p.y * R * 1.13}
            fill="#9aa" fontSize="28" textAnchor="middle" dominantBaseline="middle">
            {p.label}
          </text>
        ))}
        <circle cx={cx} cy={cy} r="4" fill="#555" />
        {dots.map((d, i) => (
          <circle key={i} cx={d.sx} cy={d.sy} r="9" fill={d.color} opacity="0.8" />
        ))}
      </svg>
    </div>
  );
}

function SurvivalView({
  candidates, groupVotes, groupStories,
}: {
  candidates: Candidate[];
  groupVotes: GroupVote[];
  groupStories: GroupStory[];
}) {
  const candName = (id: string) => candidates.find((c) => c.id === id)?.name || id;
  const storyOf = (gid: number) => groupStories.find((g) => g.group_id === gid)?.story_text;
  const results = [1, 2, 3, 4, 5, 6]
    .map((gid) => {
      const gv = groupVotes.find((g) => g.group_id === gid);
      return { gid, gv, s: gv ? computeSurvival(gv.candidate_ids) : null };
    })
    .sort((a, b) => (a.s ? a.s.survival : Infinity) - (b.s ? b.s.survival : Infinity));

  return (
    <div>
      <h1 className="text-5xl font-bold text-center text-ark-accent mb-2">第二轮 · 6 组方舟的命运</h1>
      <p className="text-center text-ark-dim text-lg mb-8">存活概率,从最低到最高</p>
      <div className="space-y-3 max-w-5xl mx-auto">
        {results.map(({ gid, gv, s }) => {
          const story = storyOf(gid);
          return (
            <div key={gid} className="bg-ark-card rounded-2xl p-5">
              <div className="flex items-center gap-6">
                <div className="text-3xl font-bold w-28">第 {gid} 组</div>
                <div className="w-32 text-right text-6xl font-bold text-ark-accent">
                  {s ? `${(s.survival * 100).toFixed(0)}%` : '—'}
                </div>
                <div className="flex-1">
                  {s && gv ? (
                    <>
                      <div className="text-lg">{gv.candidate_ids.map(candName).join(' · ')}</div>
                      <div className="text-sm text-ark-dim mt-1">
                        撑过 50 年 {(s.stage1 * 100).toFixed(0)}% ｜ 后代改变世界{' '}
                        {(s.stage2 * 100).toFixed(0)}% ｜ 期望后代 {s.children.toFixed(1)} 个
                      </div>
                    </>
                  ) : (
                    <div className="text-ark-dim text-lg">尚未提交</div>
                  )}
                </div>
              </div>
              {story && (
                <p className="mt-4 text-xl leading-relaxed text-ark-text border-t border-ark-bg pt-4 whitespace-pre-wrap">
                  {story}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
