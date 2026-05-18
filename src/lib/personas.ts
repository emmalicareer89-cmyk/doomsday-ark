/**
 * Persona matching · 末日方舟 v1
 *
 * 输入：用户选的 6 个 candidate id
 * 输出：匹配的画像（含 catch-all 兜底）
 *
 * 算法：
 *   1. 累加 5 维分数 → 用户向量
 *   2. 检查复合画像触发条件（Top 2 维度 + 分差 < 阈值）
 *   3. 检查特立独行者（与部门均值的余弦距离）
 *   4. 检查赌徒（5 维方差小于阈值）
 *   5. 否则按最高维度匹配单维画像
 */

import type { Candidate } from './candidates';

export type Dimension = 'rationality' | 'humanity' | 'future' | 'reality' | 'meaning';

export type PersonaId =
  | 'doomsday-doctor'    // 末日博士
  | 'guardian'           // 守护者
  | 'futurist'           // 未来主义者
  | 'survivor'           // 求生者
  | 'poet-blade'         // 诗与剑
  | 'tender-scientist'   // 温柔的科学家
  | 'doom-ranger'        // 末日游侠
  | 'maverick'           // 特立独行者
  | 'gambler';           // 赌徒（兜底）

export interface Persona {
  id: PersonaId;
  name: string;
  tagline: string;
  description: string;
  slogan: string;
  color: string;
}

export const PERSONAS: Record<PersonaId, Persona> = {
  'doomsday-doctor': {
    id: 'doomsday-doctor',
    name: '末日博士',
    tagline: '理性主导',
    description:
      '你相信懂规则的人才能改写规则。你的方舟里，AI 专家、工程师、医生、编程神童——理性的链条要补完整。但你也悄悄留了一些不那么"有用"的人，因为你知道再聪明的脑子，也得有人记得怎么把种子种下去。你不是冷血，你只是先算清楚再动情。',
    slogan: '我要的不是活下去，是活得有逻辑。',
    color: '#4a9eff',
  },
  'guardian': {
    id: 'guardian',
    name: '守护者',
    tagline: '人本主导',
    description:
      '你不忍心。你愿意为一个孩子让出一个位置，为一对兄妹占掉两个。你相信柔软的东西最该被保护，所以你也带上了写诗的人和懂心的人。但你不是天真——你知道这个世界还得有人挡刀，只是这次你选择先救能救的。',
    slogan: '能不能活下去不重要，重要的是值不值得活下去。',
    color: '#ff6b9d',
  },
  'futurist': {
    id: 'futurist',
    name: '未来主义者',
    tagline: '未来主导',
    description:
      '你愿意现在牺牲老人、农民、文化、回忆——只为了下一代有路可走。你的方舟里平均年龄最低。你不留过去，你只赌未来。50 年后开舱门的，不是你，是孩子。',
    slogan: '50 年后的人，不会感谢我们带了谁；他们只会感谢我们留下了谁。',
    color: '#7eff9e',
  },
  'survivor': {
    id: 'survivor',
    name: '求生者',
    tagline: '现实主导',
    description:
      '你不要博士不要诗人不要心理咨询。你要的是能干活、能扛、能修、能种的人。你不在乎过去，不在乎学历。你只在乎一件事：50 年后，这艘方舟的舱门能不能从里面打开。',
    slogan: '活下去就是意义本身。',
    color: '#ff9b3f',
  },
  'poet-blade': {
    id: 'poet-blade',
    name: '诗与剑',
    tagline: '意义主导',
    description:
      '你选了诗人、教中文的老师、还有一个酗酒但懂 AI 的研究员——你的方舟里没有特种兵。你不要肌肉，你要灵魂。你相信如果不带上诗、不带上文字、不带上一个还在思考"我们为什么是人"的脑子——方舟就只是个精致的坟墓。',
    slogan: '如果不带上诗，方舟就只是个坟墓。',
    color: '#c084fc',
  },
  'tender-scientist': {
    id: 'tender-scientist',
    name: '温柔的科学家',
    tagline: '理性 + 人本 复合',
    description:
      '你两边都要。你拒绝在"理性"和"人情"之间做选择——你说真正聪明的人不会让冷酷成为优雅。你的方舟里有顶级工程师，也有抱着女儿的母亲。你赌的是：理性可以被温柔包裹，温柔也可以靠理性维持。',
    slogan: '我不愿意为了活下去，先把自己活成机器。',
    color: '#5eead4',
  },
  'doom-ranger': {
    id: 'doom-ranger',
    name: '末日游侠',
    tagline: '现实 + 意义 复合',
    description:
      '你的方舟有点奇怪——你带了能打的特种兵，也带了写诗的脱产青年；带了种地的老农民，也带了教中文的教授。你赌两头：能活下来 + 活下来还像个人。你不信纯理性能撑过 50 年，也不信纯柔软能撑过第一年。你信的是手上有刀、心里有诗的人。',
    slogan: '能干活的人讲得出故事，才是这个时代最稀缺的人。',
    color: '#fbbf24',
  },
  'maverick': {
    id: 'maverick',
    name: '特立独行者',
    tagline: '反主流',
    description:
      '你做了和部门绝大多数人不一样的选择。这不是叛逆，是清醒。当所有人都觉得医生最重要的时候，你看到了别的东西。你的方舟里有些人没人想到要带——但你想到了。你也跳过了所有人都觉得理所当然要带的那些人。',
    slogan: '我相信我看到的，而不是大家看到的。',
    color: '#f472b6',
  },
  'gambler': {
    id: 'gambler',
    name: '赌徒',
    tagline: '全维均衡',
    description:
      '你不偏向任何一极。你想全押。这是最聪明，也是最危险的赌法。你的方舟里五种人都有——理性、人本、未来、现实、意义——你赌的是"平衡本身就是答案"。',
    slogan: '我不选边。我都要。',
    color: '#a3a3a3',
  },
};

export interface DimensionVector {
  rationality: number;
  humanity: number;
  future: number;
  reality: number;
  meaning: number;
}

export const ZERO_VECTOR: DimensionVector = {
  rationality: 0, humanity: 0, future: 0, reality: 0, meaning: 0,
};

export function computeVector(
  selectedIds: string[],
  candidates: Candidate[]
): DimensionVector {
  const v: DimensionVector = { ...ZERO_VECTOR };
  for (const id of selectedIds) {
    const c = candidates.find(x => x.id === id);
    if (!c) continue;
    v.rationality += c.rationality;
    v.humanity += c.humanity;
    v.future += c.future;
    v.reality += c.reality;
    v.meaning += c.meaning;
  }
  return v;
}

function topTwo(v: DimensionVector): [Dimension, Dimension, number, number] {
  const entries = Object.entries(v) as [Dimension, number][];
  entries.sort((a, b) => b[1] - a[1]);
  return [entries[0][0], entries[1][0], entries[0][1], entries[1][1]];
}

function variance(v: DimensionVector): number {
  const arr = Object.values(v);
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return arr.reduce((s, x) => s + (x - mean) ** 2, 0) / arr.length;
}

function cosineDistance(a: DimensionVector, b: DimensionVector): number {
  const dot =
    a.rationality * b.rationality +
    a.humanity * b.humanity +
    a.future * b.future +
    a.reality * b.reality +
    a.meaning * b.meaning;
  const magA = Math.hypot(a.rationality, a.humanity, a.future, a.reality, a.meaning);
  const magB = Math.hypot(b.rationality, b.humanity, b.future, b.reality, b.meaning);
  if (magA === 0 || magB === 0) return 1;
  return 1 - dot / (magA * magB);
}

const DIM_TO_PERSONA: Record<Dimension, PersonaId> = {
  rationality: 'doomsday-doctor',
  humanity: 'guardian',
  future: 'futurist',
  reality: 'survivor',
  meaning: 'poet-blade',
};

const COMPOSITE_RULES: Array<{ dims: [Dimension, Dimension]; persona: PersonaId }> = [
  { dims: ['rationality', 'humanity'], persona: 'tender-scientist' },
  { dims: ['reality', 'meaning'], persona: 'doom-ranger' },
];

export interface MatchResult {
  persona: Persona;
  vector: DimensionVector;
  reason: string;
}

/**
 * 主匹配函数
 *
 * @param selectedIds 用户选的 6 个 candidate id
 * @param candidates 候选人完整数据
 * @param departmentMean 部门的均值向量（来自所有已提交者，用于 maverick 判定）
 */
export function matchPersona(
  selectedIds: string[],
  candidates: Candidate[],
  departmentMean?: DimensionVector
): MatchResult {
  const vector = computeVector(selectedIds, candidates);

  // Step 1: 检查特立独行者（与部门均值距离 > 阈值）
  if (departmentMean) {
    const dist = cosineDistance(vector, departmentMean);
    if (dist > 0.35) {
      return {
        persona: PERSONAS['maverick'],
        vector,
        reason: `与部门主流方向余弦距离 ${dist.toFixed(2)}，反主流明显`,
      };
    }
  }

  // Step 2: 检查赌徒（五维方差很小，没有突出维度）
  const v = variance(vector);
  if (v < 2.5) {
    return {
      persona: PERSONAS['gambler'],
      vector,
      reason: `五维方差仅 ${v.toFixed(2)}，无突出维度`,
    };
  }

  // Step 3: 取 Top 2，看是否触发复合画像
  const [d1, d2, s1, s2] = topTwo(vector);
  if (s1 - s2 < 3) {
    for (const rule of COMPOSITE_RULES) {
      const set = new Set(rule.dims);
      if (set.has(d1) && set.has(d2)) {
        return {
          persona: PERSONAS[rule.persona],
          vector,
          reason: `${d1}=${s1} 与 ${d2}=${s2} 接近，触发复合画像`,
        };
      }
    }
  }

  // Step 4: 单维匹配
  return {
    persona: PERSONAS[DIM_TO_PERSONA[d1]],
    vector,
    reason: `${d1}=${s1} 主导`,
  };
}

/**
 * 五维五边形投影 · 第一轮大屏第 3 屏
 * 5 个顶点 = 5 维(理性-人本-未来-现实-意义,顺时针),理性在正上方。
 * 每个人 = 五维分对五个顶点的加权重心:一维独大→贴顶点,五维均衡→正中心(赌徒区)。
 */
export const DIM_LABELS: Record<Dimension, string> = {
  rationality: '理性',
  humanity: '人本',
  future: '未来',
  reality: '现实',
  meaning: '意义',
};

const PENTAGON_ORDER: Dimension[] = ['rationality', 'humanity', 'future', 'reality', 'meaning'];

export const PENTAGON_VERTICES = PENTAGON_ORDER.map((dim, i) => {
  const angle = (-90 + i * 72) * (Math.PI / 180);
  return { dim, label: DIM_LABELS[dim], x: Math.cos(angle), y: Math.sin(angle) };
});

/** 五维向量投影到五边形内坐标(x,y ∈ [-1,1],中心 = 0,0) */
export function projectToPentagon(v: DimensionVector): { x: number; y: number } {
  const vals = PENTAGON_ORDER.map((d) => v[d]);
  const sum = vals.reduce((a, b) => a + b, 0);
  if (sum === 0) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  vals.forEach((val, i) => {
    x += val * PENTAGON_VERTICES[i].x;
    y += val * PENTAGON_VERTICES[i].y;
  });
  return { x: x / sum, y: y / sum };
}
