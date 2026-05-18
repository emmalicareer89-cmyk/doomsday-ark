/**
 * 第二轮 · 个人手机端(看大屏)
 *
 * 第二轮是小组维度:只有小组代填人提交一次共识。
 * 其他人在这一页等待 / 看大屏。
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, SESSION_ID, loadLocal } from '../lib/supabase';

export default function Round2() {
  const nav = useNavigate();
  const me = loadLocal();
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!me) { nav('/'); return; }
    const check = async () => {
      const { data } = await supabase
        .from('group_votes')
        .select('group_id')
        .eq('session_id', SESSION_ID)
        .eq('group_id', me.group_id)
        .maybeSingle();
      setSubmitted(!!data);
    };
    check();
    const ch = supabase
      .channel('round2-watch')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_votes' }, check)
      .subscribe();
    return () => { ch.unsubscribe(); };
  }, [me, nav]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-6">
        <h1 className="text-3xl font-bold text-ark-accent">第二轮 · 小组讨论</h1>
        <p className="text-ark-text leading-relaxed">
          和你的小组讨论。<br />
          这一次,你们要作为一个团队,重新选出 6 个上船的人。
        </p>

        <div className="bg-ark-card rounded-xl p-5">
          <div className="text-sm text-ark-dim">第 {me?.group_id} 组</div>
          <div className={`text-xl font-bold mt-1 ${submitted ? 'text-ark-accent' : 'text-ark-dim'}`}>
            {submitted ? '✓ 本组已提交' : '尚未提交'}
          </div>
        </div>

        {me?.is_group_leader && !submitted && (
          <button
            onClick={() => nav('/group-submit')}
            className="w-full py-4 bg-ark-accent text-white font-bold rounded-lg hover:opacity-90"
          >
            去提交本组共识 →
          </button>
        )}

        <p className="text-ark-dim text-sm">接下来的结果,请看大屏。</p>
      </div>
    </div>
  );
}
