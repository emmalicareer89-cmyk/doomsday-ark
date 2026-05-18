import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase, SESSION_ID, loadLocal } from '../lib/supabase';

export default function Wait() {
  const nav = useNavigate();
  const { round } = useParams<{ round: string }>();
  const me = loadLocal();
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<string>('');

  useEffect(() => {
    if (!me) { nav('/'); return; }

    const fetchCount = async () => {
      const { count } = await supabase
        .from('votes')
        .select('*', { count: 'exact', head: true })
        .eq('session_id', SESSION_ID)
        .eq('round', Number(round));
      setCount(count || 0);
    };

    const fetchPhase = async () => {
      const { data } = await supabase
        .from('sessions')
        .select('current_phase')
        .eq('id', SESSION_ID)
        .single();
      const p = data?.current_phase || '';
      setPhase(p);
      if (round === '1') {
        // 组长第一轮不进个人结果页,留在本页看大屏;普通成员跳个人结果页
        if (p === 'round1_results' && !me?.is_group_leader) nav('/results/1');
        // 主持人切到第二轮:组长去提交本组共识,普通成员去小组讨论页
        if (p === 'round2') nav(me?.is_group_leader ? '/group-submit' : '/round2');
      }
      if (round === '2' && p === 'round2_results') nav('/results/2');
    };

    fetchCount();
    fetchPhase();

    const ch = supabase
      .channel('wait')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes' }, fetchCount)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, fetchPhase)
      .subscribe();

    return () => { ch.unsubscribe(); };
  }, [me, nav, round]);

  const watchBigScreen = me?.is_group_leader && phase === 'round1_results';

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center space-y-4 max-w-md">
        {watchBigScreen ? (
          <>
            <h1 className="text-3xl font-bold text-ark-accent">第一轮结束</h1>
            <p className="text-ark-text leading-relaxed">
              个人结果请看大屏。<br />
              稍后第二轮开始，你将代表本组提交共识。
            </p>
          </>
        ) : (
          <>
            <div className="text-6xl font-bold text-ark-accent">{count}</div>
            <div className="text-ark-dim">人已经做出选择</div>
            <div className="text-sm text-ark-dim mt-8">等待主持人揭晓 · phase: {phase}</div>
          </>
        )}
      </div>
    </div>
  );
}
