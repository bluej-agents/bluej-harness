# BlueJ Agentic Engineering Harness（蓝杰 Agent 工程护栏体系）

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 一套原生面向 **Google Antigravity**、跨平台（**macOS & Windows**）的开源 **Harness Engineering** 工程体系，在真实软件交付中实战淬炼并公开演进。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.1.0-22d3ee.svg)](#四期演进路线图harness-engineering-实战系列)
[![English README](https://img.shields.io/badge/Docs-English-0ea5e9.svg)](./README.md)

---

## 为什么需要 Harness Engineering？

现代 Coding Agent 在复杂项目里写崩，很少是因为底层大模型不够强——而是因为模型外面缺少一套靠谱的 **Harness（工程护栏与执行框架）**。

BlueJ 把前沿 AI 工程团队的核心原则转化为**拿来即跑的开源代码**，让你 60 秒就能装进自己的真实代码库：

| 核心工程支柱 | 前沿理论锚点 | BlueJ `v0.1` 已交付（立即可用） |
| :--- | :--- | :--- |
| **上下文预算与渐进式披露** | **Anthropic**（*Effective Context Engineering for AI Agents*）—— 用最小高信噪比 Token 集合对抗 **Context Rot（上下文腐烂）** | 严控常驻体积：`plugins/bluej/rules/AGENTS.md`（**仅 1.3 KB / 8 KB 上限**）；详细流程与检查清单全部沉入 `skills/` 与 `references/` 按需加载 |
| **仓库即唯一真相与动态路由** | **OpenAI**（*Harness Engineering: Leveraging Codex in an Agent-First World*）—— `AGENTS.md` 只做“地图”而非大部头百科，把 Agent 失误转化为护栏升级信号 | 原生 `.agents/plugins.json` 热加载 + `bluej-router` 强制闭环 **Spec → Slice → TDD → Verify**（`spec-forge`、`slice-planner`、`tdd-builder`、`browser-verify`） |
| **反偷懒护栏与结构化自检** | **Addy Osmani**（[`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)，MIT）—— 反偷懒借口表与工作流 Eval | `plugins/bluej/references/anti-rationalization.md` + 零依赖 `evals/structural/run.mjs`（**12 项确定性结构、预算与隔离校验**） |

> **开源致敬与原则声明**：BlueJ 诚挚致敬 Addy Osmani 开源的 MIT 项目 `addyosmani/agent-skills`，并融合了 Google、OpenAI、Anthropic 的公开工程实践博客思想。BlueJ **绝非简单汉化或换皮套壳**，而是围绕 Google Antigravity 原生机制（`AGENTS.md`、`plugins/`、渐进式 `skills/`、生命周期 `hooks.json`、独立 Subagents 与真浏览器验收）从第一性原理原创构建。

---

## 60 秒快速上手：把 BlueJ `v0.1` 装进你自己的项目

零外部依赖，支持 macOS 与 Windows，直接把 `plugins/bluej/` 复制到任意现有仓库即可生效：

### 1. 复制独立插件目录到你的仓库
```text
your-project/
├── .agents/
│   └── plugins.json
└── plugins/
    └── bluej/          # 直接复制本仓库的 plugins/bluej/
```

### 2. 用工作区相对路径注册插件（`.agents/plugins.json`）
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 3. 在 Antigravity 中打开项目并开启新会话
Antigravity 会自动发现 `plugins/bluej/`，加载精简的 **1.3 KB** 工程宪章（`rules/AGENTS.md`），并将 5 个生命周期技能注册为按需渐进式加载：

```text
用户需求 ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                             (锁死规格边界)   (拆薄垂直切片)     (红-绿-重构 TDD)  (真机 E2E + 0 报错)
```

直接这样向 Antigravity 下指令体验：
> *"请用 `bluej-router` 规划并开发 `<你的功能>` —— 先跑 `spec-forge` 和 `slice-planner`，再动手写代码。"*

---

## 本地运行本仓库与实战试金石（《Neon Protocol / 霓虹协议》）

BlueJ 的每一条规则和每一个 Skill 都不是纸上谈兵，全部在 `examples/web-game/` 的真实可玩网页游戏——**《Neon Protocol / 霓虹协议》**（5×5 赛博霓虹回合制战术网格 Roguelike）中经过实战检验。

### 1. 运行 Harness 结构自检套件（需要 Node.js v20+ LTS）
```bash
node evals/structural/run.mjs
```
预期输出：**`12 passed, 0 failed (ALL GREEN)`** —— 自动校验插件清单合法性、上下文体积预算、YAML Frontmatter、Markdown 相对链接、LF 换行符、零本机绝对路径以及插件严格零私有泄漏。

### 2. 运行《Neon Protocol》Slice 1 单测并在本地游玩
```bash
cd examples/web-game
npm install
npm test          # 26/26 Vitest 全绿（20 纯引擎状态机 + 6 双语/SVG UI）
npm run typecheck # tsc --noEmit（0 报错）
npm run build     # 纯静态生产打包
npm run dev       # 打开 http://localhost:5173/?seed=42（支持右上角 中文/EN 无损一键切换）
```

---

## 仓库目录结构

```text
bluej-harness/
├── .agents/                    # 工作区配置（通过 plugins.json 自动加载 plugins/bluej）
├── plugins/bluej/              # 100% 独立可复用的 MIT Antigravity 插件本体
│   ├── plugin.json             # 官方插件清单
│   ├── rules/AGENTS.md         # 常驻工程宪章与技能路由索引（≤ 8 KB）
│   ├── skills/                 # 5 个渐进式披露生命周期 Skill
│   └── references/             # 按需加载的反偷懒借口表与验收证据标准
├── evals/structural/           # 零依赖跨平台 Harness 结构自检套件
├── examples/web-game/          # 实战试金石：《Neon Protocol》（TypeScript + Vite + Vitest）
└── docs/                       # 大厂工程参考映射与《Neon Protocol》完整演进规格
```

---

## 四期演进路线图（Harness Engineering 实战系列）

每一个版本里程碑都同时交付**立即可用的开源 Harness 工程代码**与《Neon Protocol》的真实演进切片：

| 发布版本 | Harness Engineering 核心主题 | 观众带走的即用开源能力 | 实战游戏里程碑 |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`（当前）** | **上下文预算、动态 Skill 路由与最小 Agent Loop** | `plugins/bluej/` 5 大核心技能 + 反偷懒护栏 + `evals/structural/run.mjs` | **Neon Protocol Slice 1**：确定性 5×5 纯引擎 + 双语赛博霓虹 UI（26/26 TDD）+ 真浏览器验收 |
| **`v0.2.0`（下一期）** | **长期记忆分层设计与跨会话/跨设备零失忆** | 可复用 `memory-kit` 技能（4 层记忆模板 + 一键初始化与防膨胀巡检脚本） | 跨会话/跨设备 3 秒续接推进 **Slice 2** 战术引擎 |
| **`v0.3.0`** | **多租户 Overlay、权限边界锁死与确定性 Hooks 硬拦截** | 跨平台 `hooks.json`（`SessionStart` / `PreToolUse` / `Stop`）+ 可运行 `examples/enterprise-overlay/` 组织策略样板 + 最小权限 Subagent | **Slice 2 完整战术灵魂**：敌方意图预告、推击/撞墙/深渊/借刀杀人连锁、Undo + `Stop` Hook 实机抓包 |
| **`v1.0.0`** | **闭环验收、多 Agent 编排与 3-Tier Eval 体系** | 专家 Subagent 团队 + 双通道浏览器自动验收 + 完整 `structural` / `routing` / `behavioral` 三层 Eval | **Slice 3–4**：5 波次肉鸽构筑升级、赛博视听打磨、公网试玩上线 |

---

## 开源协议

基于 [MIT License](./LICENSE) 开源发布。
