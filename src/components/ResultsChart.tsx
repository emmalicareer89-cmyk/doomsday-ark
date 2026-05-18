import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { Candidate } from '../lib/candidates';

interface Props {
  candidates: Candidate[];
  votes: string[][];      // 每条 = 一份选择（6 个 id）
  highlightTop?: number;
}

export function ResultsChart({ candidates, votes, highlightTop = 3 }: Props) {
  const counts: Record<string, number> = {};
  for (const v of votes) for (const id of v) counts[id] = (counts[id] || 0) + 1;

  const data = candidates
    .map(c => ({ name: c.name, count: counts[c.id] || 0, id: c.id }))
    .sort((a, b) => b.count - a.count);

  const topThreshold = data[Math.min(highlightTop - 1, data.length - 1)]?.count || 0;
  const bottomThreshold = data[Math.max(0, data.length - highlightTop)]?.count || 0;

  return (
    <div className="w-full h-96 bg-ark-card rounded-xl p-4">
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ left: 20, right: 30, top: 10, bottom: 10 }}>
          <XAxis type="number" tick={{ fill: '#8a8a95', fontSize: 12 }} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#e8e8ed', fontSize: 13 }} width={90} />
          <Tooltip
            contentStyle={{ background: '#1a1a24', border: 'none', borderRadius: 8 }}
            cursor={{ fill: '#ffffff10' }}
          />
          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
            {data.map((entry) => (
              <Cell
                key={entry.id}
                fill={
                  entry.count >= topThreshold
                    ? '#ff6b35'
                    : entry.count <= bottomThreshold
                    ? '#4a4a55'
                    : '#7a7a85'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
