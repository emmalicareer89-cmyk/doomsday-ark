import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, SESSION_ID, loadLocal } from '../lib/supabase';
import { VoteSelector } from '../components/VoteSelector';
import { TOTAL_SLOTS, validateSelection } from '../lib/candidates';
import type { Candidate } from '../lib/candidates';

export default function GroupSubmit() {
  const nav = useNavigate();
  const me = loadLocal();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!me) { nav('/'); return; }
    if (!me.is_group_leader) { nav('/round2'); return; }
    supabase
      .from('candidates')
      .select('*')
      .eq('session_id', SESSION_ID)
      .order('display_order')
      .then(({ data }) => setCandidates((data as Candidate[]) || []));
  }, [me, nav]);

  async function submit() {
    if (!me) return;
    const v = validateSelection(selected, candidates);
    if (!v.valid) { setError(v.message || '选择不合法'); return; }
    setSubmitting(true);
    const { error } = await supabase
      .from('group_votes')
      .upsert({
        session_id: SESSION_ID,
        group_id: me.group_id,
        candidate_ids: selected,
        submitted_by: me.id,
      }, { onConflict: 'session_id,group_id' });
    setSubmitting(false);
    if (error) { setError(error.message); return; }
    nav('/round2');
  }

  return (
    <div className="min-h-screen p-4 pb-24">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-4">
          <div className="inline-block px-3 py-1 bg-ark-accent text-white rounded text-xs mb-2">
            第 {me?.group_id} 组 · 代填人
          </div>
          <h1 className="text-xl font-bold text-ark-accent">提交本组共识</h1>
          <p className="text-ark-dim text-xs mt-1">这是你们组的最终答案</p>
        </div>

        <VoteSelector candidates={candidates} selected={selected} onChange={setSelected} />

        {error && <p className="text-red-400 text-center mt-4">{error}</p>}

        <button
          onClick={submit}
          disabled={submitting || selected.reduce((s, id) => s + (candidates.find(c => c.id === id)?.slots_taken || 0), 0) !== TOTAL_SLOTS}
          className="fixed bottom-4 left-4 right-4 max-w-2xl mx-auto py-4 bg-ark-accent text-white font-bold rounded-lg shadow-2xl disabled:opacity-30"
        >
          {submitting ? '提交中…' : `提交第 ${me?.group_id} 组共识`}
        </button>
      </div>
    </div>
  );
}
