import { useMemo } from 'react';
import type { Candidate } from '../lib/candidates';
import { TOTAL_SLOTS } from '../lib/candidates';

interface Props {
  candidates: Candidate[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export function VoteSelector({ candidates, selected, onChange }: Props) {
  const slotsUsed = useMemo(
    () => selected.reduce((s, id) => s + (candidates.find(c => c.id === id)?.slots_taken || 0), 0),
    [selected, candidates]
  );

  function toggle(id: string) {
    const c = candidates.find(x => x.id === id);
    if (!c) return;
    if (selected.includes(id)) {
      onChange(selected.filter(x => x !== id));
    } else {
      if (slotsUsed + c.slots_taken > TOTAL_SLOTS) return;
      onChange([...selected, id]);
    }
  }

  return (
    <div>
      <div className="sticky top-0 bg-ark-bg/95 backdrop-blur z-10 py-3 border-b border-ark-card">
        <div className="text-center">
          <span className={`text-2xl font-bold ${slotsUsed === TOTAL_SLOTS ? 'text-ark-accent' : 'text-ark-dim'}`}>
            {slotsUsed} / {TOTAL_SLOTS}
          </span>
          <span className="text-ark-dim text-sm ml-2">名额已用</span>
        </div>
      </div>

      <div className="space-y-2 mt-4">
        {candidates.map((c) => {
          const isSelected = selected.includes(c.id);
          const wouldExceed = !isSelected && (slotsUsed + c.slots_taken > TOTAL_SLOTS);
          return (
            <button
              key={c.id}
              onClick={() => toggle(c.id)}
              disabled={wouldExceed}
              className={`w-full text-left rounded-xl p-4 transition ${
                isSelected
                  ? 'bg-ark-accent/20 border-2 border-ark-accent'
                  : wouldExceed
                  ? 'bg-ark-card opacity-40 border-2 border-transparent'
                  : 'bg-ark-card border-2 border-transparent active:scale-98'
              }`}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-bold">
                  {isSelected && '✓ '}
                  {c.name}
                </span>
                <span className="text-xs text-ark-dim">
                  {c.role}
                  {c.slots_taken > 1 && <span className="text-ark-accent font-bold ml-2">·{c.slots_taken}</span>}
                </span>
              </div>
              <div className="text-xs text-ark-dim mt-1">{c.highlight} ／ {c.drawback}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
