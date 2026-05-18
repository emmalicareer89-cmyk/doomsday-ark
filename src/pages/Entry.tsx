import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, SESSION_ID, saveLocal } from '../lib/supabase';

export default function Entry() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const isLeader = params.get('role') === 'leader';
  const [name, setName] = useState('');
  const [groupId, setGroupId] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) {
      setError('请输入名字');
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('participants')
      .upsert({
        session_id: SESSION_ID,
        display_name: name.trim(),
        group_id: groupId,
        is_group_leader: isLeader,
      }, { onConflict: 'session_id,display_name' })
      .select()
      .single();
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    saveLocal({
      id: data.id,
      display_name: data.display_name,
      group_id: data.group_id,
      is_group_leader: data.is_group_leader,
    });
    nav('/ready');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-ark-card rounded-2xl p-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-ark-accent">末日方舟</h1>
          <p className="text-ark-dim text-sm mt-1">2026 Q2 数字化部例会</p>
        </div>

        <div className={`rounded-lg p-3 text-sm ${
          isLeader
            ? 'bg-ark-accent/15 border border-ark-accent text-ark-text'
            : 'bg-ark-bg text-ark-dim'
        }`}>
          {isLeader ? (
            <>
              你正在以<span className="font-bold text-ark-accent">小组代填人</span>身份加入。
              第一轮和大家一起投票，第二轮代表本组提交共识。结果请看大屏。
            </>
          ) : (
            <>你正在以普通成员身份加入。如果你是本组代填人，请改扫代填人专属二维码。</>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-ark-dim mb-1 block">你的名字</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="姓名"
              className="w-full px-4 py-3 bg-ark-bg rounded-lg outline-none focus:ring-2 focus:ring-ark-accent"
            />
          </div>

          <div>
            <label className="text-sm text-ark-dim mb-1 block">你的小组（1-6）</label>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <button
                  key={g}
                  onClick={() => setGroupId(g)}
                  className={`py-3 rounded-lg font-bold ${
                    groupId === g ? 'bg-ark-accent text-white' : 'bg-ark-bg text-ark-dim'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            onClick={submit}
            disabled={loading}
            className="w-full py-4 bg-ark-accent text-white font-bold rounded-lg hover:opacity-90 disabled:opacity-50"
          >
            {loading ? '加入中…' : '加入方舟选拔委员会'}
          </button>
        </div>
      </div>
    </div>
  );
}
