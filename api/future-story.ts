/**
 * Vercel Serverless Function · POST /api/future-story
 *
 * 为某个小组生成"50 年后开舱"的故事——基于该组共识的 6 人 + 生存分推演结果。
 * 故事基调严格匹配存活概率:高→劫后微光,低→苍凉,接近 0→灭绝。
 *
 * 安全:API key 在 Vercel 服务端,前端永不接触。
 * 环境变量:ANTHROPIC_API_KEY / SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
 */
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { computeSurvival } from '../src/lib/survival';
import type { SurvivalResult } from '../src/lib/survival';

const MODEL = 'claude-sonnet-4-6';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { session_id, group_id } = req.body || {};
    if (!session_id || group_id == null) {
      return res.status(400).json({ error: 'Missing session_id or group_id' });
    }

    const supabase = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 1. LLM 开关
    const { data: session } = await supabase
      .from('sessions').select('llm_enabled').eq('id', session_id).single();
    if (!session?.llm_enabled) {
      return res.status(403).json({ error: 'LLM feature disabled', code: 'LLM_DISABLED' });
    }

    // 2. 取该组共识
    const { data: gv } = await supabase
      .from('group_votes').select('candidate_ids')
      .eq('session_id', session_id).eq('group_id', group_id).single();
    if (!gv) return res.status(400).json({ error: '该组尚未提交共识' });

    // 3. 取候选人完整数据
    const { data: cands } = await supabase
      .from('candidates').select('*').eq('session_id', session_id);
    if (!cands || cands.length === 0) {
      return res.status(500).json({ error: 'No candidates' });
    }
    const selected = (gv.candidate_ids as string[])
      .map((id) => cands.find((c: any) => c.id === id))
      .filter(Boolean);

    // 4. 推演生存结果 + 调 Claude
    const result = computeSurvival(gv.candidate_ids);
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const message = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      messages: [{ role: 'user', content: buildPrompt(selected, result) }],
    });
    const storyText = message.content
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('\n')
      .trim();
    if (!storyText) return res.status(500).json({ error: 'Empty story' });

    // 5. 写入(每组一个,重新生成则覆盖)
    const survivalPct = Math.round(result.survival * 100);
    const { error: upErr } = await supabase.from('group_stories').upsert({
      session_id,
      group_id,
      candidate_ids: gv.candidate_ids,
      story_text: storyText,
      survival_pct: survivalPct,
      model: MODEL,
    }, { onConflict: 'session_id,group_id' });
    if (upErr) return res.status(500).json({ error: 'DB write failed', detail: upErr.message });

    return res.status(200).json({ story: storyText, survival_pct: survivalPct });
  } catch (err: any) {
    console.error('future-story error:', err);
    return res.status(500).json({ error: 'Server error', detail: err?.message });
  }
}

function buildPrompt(people: any[], s: SurvivalResult): string {
  const roster = people
    .map((c) => `- ${c.name}（${c.age}岁，${c.role}）：${c.highlight}；缺点：${c.drawback}`)
    .join('\n');

  const survivedFifty =
    s.stage1 > 0.6 ? '撑过了那 50 年'
    : s.stage1 > 0.35 ? '勉强撑过那 50 年，伤亡惨重'
    : '没能撑过那 50 年，方舟在中途就死寂了';
  const childLine =
    s.children < 0.5 ? '没有一个孩子出生，血脉在这里断绝'
    : s.children < 1.5 ? '只有一两个孩子在舱里出生'
    : `舱里出生了约 ${Math.round(s.children)} 个孩子`;

  const suf: [string, number][] = [
    ['医疗', s.sufficiency.medical],
    ['物资', s.sufficiency.supplies],
    ['知识传承', s.sufficiency.knowledge],
    ['文化传承', s.sufficiency.culture],
  ];
  suf.sort((a, b) => a[1] - b[1]);
  const weakest = suf[0][0];
  const strongest = suf[suf.length - 1][0];

  return `背景：2045 年，AI 具身智能爆发，与人类争夺资源，地表已不属于人类。仅剩一艘地下方舟，6 个人 + 50 年生存期，之后由他们的后代开舱、重启文明。

某个小组共识选出的 6 人：
${roster}

这艘方舟最终的命运（由生存模型推演，你必须严格据此定调）：
- 存活概率：${Math.round(s.survival * 100)}%
- 这群人${survivedFifty}
- 繁衍结果：${childLine}
- 最强的一环：${strongest}；最弱、最终拖垮他们的一环：${weakest}

请据此写一段「50 年后开舱」的小说片段，要求：
1. 100-130 字，冷峻、画面感强、不煽情
2. 基调必须匹配存活概率：高→劫后余生的微光；低→苍凉；接近 0→灭绝、无人开舱
3. 具体写：谁活下来、谁没有、什么被保留、什么永远丢失了
4. 自然融入"${weakest}"这一环是如何拖垮他们的
5. 结尾给一句让人记得住的冷句
6. 全中文，文学化，直接写场景，不要前言、不要人物清单

直接输出故事。`;
}
