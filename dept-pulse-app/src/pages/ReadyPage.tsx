import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadLocal } from '../lib/supabase';

export default function ReadyPage() {
  const nav = useNavigate();
  const me = loadLocal();

  useEffect(() => {
    if (!me) nav('/');
  }, [me, nav]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md text-center space-y-8">
        <h1 className="text-4xl font-bold text-ark-accent">准备好了吗？</h1>
        <p className="text-ark-text leading-relaxed text-lg">
          门外站着 10 个人。<br />
          方舟只有 6 个位置。<br />
          50 年后，由他们和他们的孩子，重启文明。
        </p>
        <p className="text-ark-dim text-sm">
          凭直觉。选谁不重要——选谁、不选谁的理由，才重要。
        </p>
        <button
          onClick={() => nav('/vote/1')}
          className="w-full py-4 bg-ark-accent text-white font-bold rounded-lg hover:opacity-90"
        >
          做出你的选择 →
        </button>
      </div>
    </div>
  );
}
