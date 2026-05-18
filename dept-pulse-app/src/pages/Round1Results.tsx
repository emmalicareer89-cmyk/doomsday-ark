/**
 * 第一轮结果 · 个人视角(我是谁)
 *
 * 第一轮只回答"我是谁":你选的 6 个人 + 人格画像 + 五维分布。
 * 50 年后故事已移到第二轮(小组维度)。部门统计在大屏。
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, SESSION_ID, loadLocal } from '../lib/supabase';
import { matchPersona, computeVector, ZERO_VECTOR, DIM_LABELS } from '../lib/personas';
import type { DimensionVector, Dimension, MatchResult } from '../lib/personas';
import type { Candidate } from '../lib/candidates';

export default function Round1Results() {
  const nav = useNavigate();
  const me = loadLocal();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [myPicks, setMyPicks] = useState<string[]>([]);
  const [result, setResult] = useState<MatchResult | null>(null);

  useEffect(() => {
    if (!me) { nav('/'); return; }
    (async () => {
      const [{ data: cands }, { data: myVote }, { data: allVotes }] = await Promise.all([
        supabase.from('candidates').select('*').eq('session_id', SESSION_ID).order('display_order'),
        supabase.from('votes').select('candidate_ids')
          .eq('session_id', SESSION_ID).eq('participant_id', me.id).eq('round', 1).maybeSingle(),
        supabase.from('votes').select('candidate_ids').eq('session_id', SESSION_ID).eq('round', 1),
      ]);
      const cs = (cands as Candidate[]) || [];
      setCandidates(cs);
      if (!myVote) return;
      setMyPicks(myVote.candidate_ids);

      const all = ((allVotes as { candidate_ids: string[] }[]) || [])
        .map((v) => computeVector(v.candidate_ids, cs));
      const mean: DimensionVector = { ...ZERO_VECTOR };
      if (all.length) {
        for (const v of all) {
          mean.rationality += v.rationality; mean.humanity += v.humanity;
          mean.future += v.future; mean.reality += v.reality; mean.meaning += v.meaning;
        }
        const n = all.length;
        mean.rationality /= n; mean.humanity /= n; mean.future /= n;
        mean.reality /= n; mean.meaning /= n;
      }
      setResult(matchPersona(myVote.candidate_ids, cs, mean));
    })();

    // 主持人切到 round2:组长去提交本组共识,其他人去看大屏
    const ch = supabase
      .channel('r1-results-phase')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${SESSION_ID}` },
        (p: any) => {
          if (p.new.current_phase === 'round2') {
            nav(me?.is_group_leader ? '/group-submit' : '/round2');
          }
        })
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [me, nav]);

  const picked = candidates.filter((c) => myPicks.includes(c.id));
  const vec = result?.vector;
  const dimMax = vec
    ? Math.max(vec.rationality, vec.humanity, vec.future, vec.reality, vec.meaning, 1)
    : 1;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-ark-accent">你的方舟</h1>
          <p className="text-ark-dim text-sm mt-1">这是你选择带上船的 6 个人</p>
        </div>

        <div className="space-y-2">
          {picked.map((c) => (
            <div key={c.id} className="bg-ark-card rounded-xl p-4">
              <div className="flex items-baseline justify-between">
                <span className="font-bold">{c.name}</span>
                <span className="text-xs text-ark-dim">{c.role}</span>
              </div>
              <div className="text-xs text-ark-dim mt-1">{c.highlight}</div>
            </div>
          ))}
        </div>

        {result && vec && (
          <>
            <div className="bg-ark-card rounded-xl p-6">
              <div className="text-center">
                <p className="text-ark-dim text-sm">你是——</p>
                <h2 className="text-3xl font-bold mt-1" style={{ color: result.persona.color }}>
                  {result.persona.name}
                </h2>
                <p className="text-ark-dim text-xs mt-1">{result.persona.tagline}</p>
              </div>
              <p className="mt-4 text-sm leading-relaxed">{result.persona.description}</p>
              <p className="mt-3 italic text-center" style={{ color: result.persona.color }}>
                「{result.persona.slogan}」
              </p>
            </div>

            <div className="bg-ark-card rounded-xl p-6">
              <div className="text-sm text-ark-dim mb-3">你的五维分布</div>
              <div className="space-y-2">
                {(Object.keys(DIM_LABELS) as Dimension[]).map((dim) => (
                  <div key={dim} className="flex items-center gap-3">
                    <span className="w-12 text-sm">{DIM_LABELS[dim]}</span>
                    <div className="flex-1 bg-ark-bg rounded-full h-3 overflow-hidden">
                      <div className="h-full rounded-full"
                        style={{ width: `${(vec[dim] / dimMax) * 100}%`, background: result.persona.color }} />
                    </div>
                    <span className="w-8 text-right text-sm text-ark-dim">{vec[dim]}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="text-center text-ark-dim text-sm py-4">
          等待主持人继续……
        </div>
      </div>
    </div>
  );
}
