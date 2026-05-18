---
title: Dept Pulse App · 部门心理画像收集器
type: exploring-task
id: EXP-DPA-001
domain: dept-leadership-lab tooling
trigger: co-created
status: in-progress
created: 2026-05-15
tags: [web-app, dept-leadership-lab, warming-up, 末日方舟]
---

# Dept Pulse App

Emma 的部门例会工具——长期心理画像收集器。

## 当前测试模板

**末日方舟（v1）**：10 个候选人选 6 个上船，揭示个人价值观画像。
- 第一轮：30 人个人投票
- 第二轮：6 组讨论后小组共识投票
- 实时可视化 + 8 + 1 个画像匹配

## 长期定位

每次例会换一个测试模板（罗宾汉 / 西游记 / 价值观九宫格 / 困境三选一 ...），长期累积团队心智地图。

## 技术栈

- 前端：React 18 + Vite + TypeScript + Tailwind CSS
- 后端：Supabase（数据库 + 实时同步 + Auth）
- 可视化：Recharts
- 部署：Vercel

## 快速开始

```bash
cd exploring/dept-pulse-app
npm install
cp .env.example .env.local
# 填入 Supabase URL 和 ANON_KEY

# 在 Supabase Console 执行 supabase/schema.sql
# 然后 supabase/seed.sql（10 候选人）
# 然后 supabase/migration-llm.sql（LLM 故事功能数据表）

npm run dev
# 访问 http://localhost:5173
```

## LLM 故事功能

第二轮揭晓时，为每个小组生成"50 年后开舱"的故事——基于该组共识的 6 人 +
生存分推演结果，故事基调匹配存活概率(高→劫后微光,低→苍凉)。

- 模型：Claude Sonnet 4.6（6 组 6 次调用，成本可忽略）
- Emma 在 `/admin` 逐组生成；可一键关闭 LLM 开关
- 安全：API key 在 Vercel 服务端，前端永不接触
- 本地 `npm run dev` 不跑 serverless 函数，故事生成需部署 Vercel 后或用 `vercel dev`

部署 Vercel 时需要 3 个环境变量：
- `ANTHROPIC_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`（绝密，service_role 才能写库）

## 部署到 Vercel

```bash
npm install -g vercel
vercel
# 在 Vercel Dashboard 配置环境变量 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY
```

部署后给 30 个员工二维码，扫码即用。

### 两种入场二维码

身份完全由二维码决定，进入页没有手动勾选。准备两个二维码（用部署后的域名替换 `<域名>`）：

- **普通员工码**：`https://<域名>/` —— 普通成员
- **代填人码**：`https://<域名>/?role=leader` —— 自动标记为代填人

每组指定 1 人发代填人码，其余 24 人发普通码。两种码进入页都只填名字 + 选组号，
进入页顶部会显示当前身份；扫错码就改扫另一个码。

两种身份第一轮都投个人票（数据都进 30 人画像）。区别在揭晓环节：

- **普通成员**：第一轮看到自己的个人结果页（方舟 + 人格画像 + 五维）
- **代填人**：第一轮个人结果只看大屏，不进个人结果页；第二轮代表本组提交共识

## 路由

| 路径 | 说明 |
|---|---|
| `/` | 进入页（普通成员入口：名字 + 组号） |
| `/?role=leader` | 进入页（代填人入口：名字 + 组号，标记为代填人） |
| `/ready` | 准备页（规则简介，进投票前） |
| `/vote/1` | 第一轮个人投票（选 6 个） |
| `/wait/1` | 等待页（普通成员→个人结果；代填人→留页看大屏） |
| `/results/1` | 第一轮个人结果（你的方舟 + 人格画像 + 五维，仅普通成员） |
| `/round2` | 第二轮小组讨论页（非代填人看大屏，代填人去提交） |
| `/group-submit` | 小组代填人提交本组共识 |
| `/admin` | Emma 后台（密码保护：phase 控制 + 各组生存分 + 生成故事） |
| `/big-screen` | 投影大屏（第一轮 3 屏 / 第二轮生存分；←→ 手动切 / F 全屏 / A 回自动） |

## 核心数据模型

见 `supabase/schema.sql`。

## 画像匹配逻辑

见 `src/lib/personas.ts`。
8 个主画像 + 1 个赌徒兜底 + 特立独行者覆盖匹配。
