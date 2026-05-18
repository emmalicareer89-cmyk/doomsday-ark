/**
 * 末日方舟 · 第二轮生存分引擎
 *
 * 与第一轮人格(personas.ts)完全独立——这是"两套数":
 *   第一轮用原五维(理性/人本/未来/现实/意义)做人格画像;
 *   第二轮用这里的 4 个生存系统 + 繁衍模型做生存概率。
 *
 * 公式(与 Emma 共同设计,2026-05):
 *   存活概率 = 阶段一 × 阶段二
 *   阶段一(撑过50年)   = min(医疗充分度, 物资充分度)
 *   阶段二(后代改变世界) = (孩子数 / 4) × min(知识充分度, 文化充分度)
 *   充分度 = 0.2 + 0.8 × min(系统总分 / 目标分, 1)      ← 0.2 地板:不归零
 *   孩子数 = min(配对数 × 1.5 × 医疗修正, 4)
 *   医疗修正 = 0.4 + 0.6 × 医疗充分度
 *
 * 设计要点:阶段间相乘(撑不过50年/没后代 → 总分崩);阶段内取短板。
 */

export type SurvivalSystem = 'knowledge' | 'culture' | 'medical' | 'supplies';

interface SystemScores {
  knowledge: number; // 知识:能传给后代的本领与学识
  culture: number;   // 文化:传给后代"我们是谁、为什么活"
  medical: number;   // 医疗:接生、治病、照护
  supplies: number;  // 物资:食物、防卫、维修
}

/** 每张候选人卡的第二轮生存系统分(陈姐卡含女儿、双胞胎卡含兄妹) */
export const SYSTEM_SCORES: Record<string, SystemScores> = {
  lin:    { knowledge: 5, culture: 3, medical: 1, supplies: 1 },
  wu:     { knowledge: 3, culture: 3, medical: 1, supplies: 4 },
  mi:     { knowledge: 2, culture: 5, medical: 0, supplies: 0 },
  chen:   { knowledge: 4, culture: 2, medical: 5, supplies: 1 },
  azhe:   { knowledge: 3, culture: 2, medical: 0, supplies: 5 },
  lily:   { knowledge: 3, culture: 2, medical: 4, supplies: 0 },
  zhao:   { knowledge: 4, culture: 1, medical: 0, supplies: 4 },
  siyuan: { knowledge: 3, culture: 2, medical: 0, supplies: 1 },
  jiang:  { knowledge: 2, culture: 5, medical: 0, supplies: 0 },
  twins:  { knowledge: 1, culture: 1, medical: 0, supplies: 2 },
};

interface Person {
  gender: 'M' | 'F';
  age: number;
  /** 同 family 的人不能互相配对(双胞胎兄妹、母女) */
  family?: string;
}

/** 候选人卡 → 实际人员。陈姐带女儿、双胞胎是两个人。 */
export const ROSTER: Record<string, Person[]> = {
  lin:    [{ gender: 'M', age: 38 }],
  wu:     [{ gender: 'M', age: 60 }],
  mi:     [{ gender: 'F', age: 24 }],
  chen:   [{ gender: 'F', age: 45, family: 'chen' }, { gender: 'F', age: 14, family: 'chen' }],
  azhe:   [{ gender: 'M', age: 30 }],
  lily:   [{ gender: 'F', age: 28 }],
  zhao:   [{ gender: 'M', age: 42 }],
  siyuan: [{ gender: 'M', age: 9 }],
  jiang:  [{ gender: 'M', age: 55 }],
  twins:  [{ gender: 'M', age: 14, family: 'twins' }, { gender: 'F', age: 14, family: 'twins' }],
};

/** 充分度目标分(初始值,跑出真实数据后可校准) */
const TARGETS: Record<SurvivalSystem, number> = {
  medical: 9, supplies: 9, knowledge: 16, culture: 14,
};
const FLOOR = 0.2;
const CHILDREN_PER_PAIR = 1.5;
const MAX_CHILDREN = 4;

/** 可生育判定:女 18-45,男 18-50 */
function fertileNow(p: Person): boolean {
  const max = p.gender === 'F' ? 45 : 50;
  return p.age >= 18 && p.age <= max;
}
/** 现在 <18 的孩子,50 年里会长大进入生育期 */
function fertileFuture(p: Person): boolean {
  return p.age < 18;
}

function sufficiency(total: number, target: number): number {
  return FLOOR + (1 - FLOOR) * Math.min(total / target, 1);
}

/** 最大异性配对数,排除同 family(增广路径匹配,人数小直接跑) */
function maxPairs(people: Person[]): number {
  const males = people.filter((p) => p.gender === 'M');
  const females = people.filter((p) => p.gender === 'F');
  const matchOfFemale: number[] = new Array(females.length).fill(-1);

  const canPair = (m: Person, f: Person) => !(m.family && m.family === f.family);

  function augment(mi: number, seen: boolean[]): boolean {
    for (let fi = 0; fi < females.length; fi++) {
      if (seen[fi] || !canPair(males[mi], females[fi])) continue;
      seen[fi] = true;
      if (matchOfFemale[fi] === -1 || augment(matchOfFemale[fi], seen)) {
        matchOfFemale[fi] = mi;
        return true;
      }
    }
    return false;
  }

  let count = 0;
  for (let mi = 0; mi < males.length; mi++) {
    if (augment(mi, new Array(females.length).fill(false))) count++;
  }
  return count;
}

export interface SurvivalResult {
  /** 存活概率 0-1 */
  survival: number;
  stage1: number;
  stage2: number;
  /** 期望后代数 0-4 */
  children: number;
  nowPairs: number;
  futurePairs: number;
  totals: SystemScores;
  sufficiency: Record<SurvivalSystem, number>;
}

/** 给一组 6 个候选人 id,算出生存结果 */
export function computeSurvival(candidateIds: string[]): SurvivalResult {
  const totals: SystemScores = { knowledge: 0, culture: 0, medical: 0, supplies: 0 };
  for (const id of candidateIds) {
    const s = SYSTEM_SCORES[id];
    if (!s) continue;
    totals.knowledge += s.knowledge;
    totals.culture += s.culture;
    totals.medical += s.medical;
    totals.supplies += s.supplies;
  }

  const suf = {
    medical: sufficiency(totals.medical, TARGETS.medical),
    supplies: sufficiency(totals.supplies, TARGETS.supplies),
    knowledge: sufficiency(totals.knowledge, TARGETS.knowledge),
    culture: sufficiency(totals.culture, TARGETS.culture),
  };

  const people = candidateIds.flatMap((id) => ROSTER[id] ?? []);
  const nowPairs = maxPairs(people.filter(fertileNow));
  const futurePairs = maxPairs(people.filter(fertileFuture));
  const medModifier = 0.4 + 0.6 * suf.medical;
  const children = Math.min(
    (nowPairs + futurePairs) * CHILDREN_PER_PAIR * medModifier,
    MAX_CHILDREN
  );

  const stage1 = Math.min(suf.medical, suf.supplies);
  const stage2 = (children / MAX_CHILDREN) * Math.min(suf.knowledge, suf.culture);
  const survival = stage1 * stage2;

  return { survival, stage1, stage2, children, nowPairs, futurePairs, totals, sufficiency: suf };
}
