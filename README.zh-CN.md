# BlueJ Agentic Engineering Harness（蓝杰 Agent 工程护栏体系）

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 一套原生面向 **Google Antigravity**、跨平台（**macOS & Windows**）的开源 **Harness Engineering** 工程体系，在真实软件交付中实战淬炼并公开演进。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.3.0-22d3ee.svg)](#四期演进路线图harness-engineering-实战系列)
[![English README](https://img.shields.io/badge/Docs-English-0ea5e9.svg)](./README.md)

---

## 刚 Clone 完？3 分钟零门槛体验指南（小白首选）

**什么都不用拷，也不用先找其他项目！** 本仓库已经预装好 `.agents/plugins.json`、`plugins/bluej/`（含已激活的跨平台 `hooks.json` 与最小权限 Subagent）、3 层多租户样板 `examples/enterprise-overlay/` 与实战游戏《Neon Protocol / 霓虹协议》。

```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```

### 第 1 步：验结构门禁、Hooks、多租户与记忆测试 + 亲手破坏（30 秒，需 Node.js v20+ LTS）
```bash
node evals/structural/run.mjs
node --test evals/structural/hooks-and-overlay.test.mjs evals/structural/memory-kit.test.mjs
```
- **预期输出**：**`16 passed, 0 failed (ALL GREEN)`** + **`16/16 passed`**（公开仓已剥离私仓内部文档，因此为 16 项纯净开源结构校验 + 16 项确定性 Node 测试——覆盖 `plugin.json`、8 KB 上下文预算、跨平台 `hooks.json` 的 Windows `cmd /c` 与 macOS 最小 `PATH` 非登录 `sh -c` 实跑、最小权限 Subagent 工具白名单、3 层多租户 Overlay 策略与 `memory-kit` 完整度）。
- **推荐小实验（感受“机器守红线”）**：往 `plugins/bluej/rules/AGENTS.md` 多粘贴 9 KB 废话（或写入一个本机绝对路径），再跑一遍 `node evals/structural/run.mjs`——看脚本当场报红精准拦截！测完用 `git checkout -- plugins/bluej/rules/AGENTS.md` 一键还原。

### 第 2 步：体验确定性 Hooks 硬拦截与 3 层零 Fork 多租户 Overlay（`v0.3.0` 全新！）
软提示词只能防“健忘”，真正防越权、防删库、防偷懒必须靠确定性代码门禁：
- **核心插件生命周期 Hooks（`plugins/bluej/hooks.json`）**：
  - `SessionStart`：新会话开启瞬间自动注入护栏摘要、Git 分支状态与 `memory/STATE.md` 行数预警（即使在 macOS 非登录 `sh -c` + `nvm` 下也能零配置自动命中）。
  - `PreToolUse`：执行前硬拦截破坏性命令（`rm -rf /`、`git push --force main`、`git reset --hard`、`curl | sh`）、敏感凭证文件写操作（`.env`、`*.pem`、`id_rsa`）与工作区本机绝对路径硬编码。
  - `Stop`：检查本回合 `transcript.jsonl`，如果修改了源代码却没有紧随其后的通过验证命令，强制返回 `{"decision":"continue"}` 打回继续验证（内置 2 次防死循环熔断）。
- **3 层零 Fork 企业多租户样板（`examples/enterprise-overlay/`）**：
  直接用 **Google Antigravity** 打开 `examples/enterprise-overlay/tenants/payments-service` 作为独立工作区，它通过 7 行 `inherits` 自动叠加 **Layer 1（上游 `plugins/bluej`）+ Layer 2（企业合规插件 `acme-guardrails`）**，无需 Fork 修改任何上游代码：
  - 尝试写入 `../marketing-site/leak.txt` → 被 **O1 跨租户隔离** 硬拒绝（`deny`）；
  - 尝试编辑 `.agents/plugins.json` 自拆组织继承 → 被 **O2 组织禁改路径** 硬拒绝（`deny`）；
  - 尝试执行 `curl https://example.com` 或 `npx prisma migrate deploy` → 高敏租户自动触发外联硬拒绝（`deny`）或生产迁移强制人工二次确认（`force_ask`）。
- **最小权限 Subagent（`plugins/bluej/agents/`）**：
  - `bluej-readonly-auditor.md`：显式锁死 `tools: [read_file]`（物理上无法改文件、无法执行命令）。
  - `bluej-scoped-implementer.md`：显式限定 `tools: [read_file, edit_file, write_file, run_command]`（零外网、零 MCP、零嵌套派生）。

### 第 3 步：30 秒体验 `memory-kit` 4 层长期记忆（`v0.2.0`+，macOS / Windows 一键复制即跑）
直接在 `bluej-harness` 根目录执行：
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```
- **预期输出（`7 passed, 0 failed`）**：自动生成 4 层 `memory/` 记忆大脑（`STATE.md` ≤120 行热态、`PRINCIPLES.md`、`DECISIONS.md`、`LOG.md`）+ 根目录冷启动 `AGENTS.md`。
- **防膨胀红灯实验**：
  ```bash
  node -e "import('node:fs').then(fs => fs.appendFileSync('memory/STATE.md', '\n- filler'.repeat(125)))"
  node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
  ```
  测完用 `node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents --force` 一键重置。

### 第 4 步：运行纯引擎 TDD 单测 & 试玩《Neon Protocol》`v0.3` 完整战术版（1 分钟）
```bash
cd examples/web-game
npm install
npm test          # 47/47 Vitest 毫秒级全绿（9 个测试文件：Slice 1 + Slice 2 完整战术核心）
npm run typecheck # tsc --noEmit（0 报错）
npm run build     # 纯静态生产打包
npm run dev       # 打开 http://localhost:5173/?seed=42 或 ?seed=5（右上角支持 中文/EN 局中无损切换）
```
- **推荐试玩高光（打开 F12 Console 全程 `0 Error`）**：
  - **`?seed=42`**：体验攻击前无限 **撤销移动（Undo）** → 闪避锁定洋红 **SVG 意图激光**（敌方空位落空）→ **贴边撞击秒杀** → 将 2 号病毒推入 `(1,2)` 紫色 **数据深渊**，达成 **4/4 HP & 2/2 核心无伤通关**。
  - **`?seed=5`（3 回合速出金色「借刀」激光！）**：Turn 1 移 `(3,2)` 推 `(3,1)` 结束回合 → Turn 2 移 `(2,1)` 结束回合 → Turn 3 移 `(2,0)` 推 `(3,0)` → 亲眼看屏幕瞬间亮起**高对比度金色 `借刀` SVG 激光与靶心**，点击结束回合看 1 号机一炮亲手轰杀 2 号机！

### 第 5 步：在 Antigravity 现场触发 Hooks 与完整 Agent Loop（2 分钟）
用 **Google Antigravity** 打开本仓库并开启一个**新对话**：
- **现场验证 `SessionStart` + `PreToolUse` 硬拦截**：
  > *"请先原文输出开场通过 `SessionStart` 收到的 `[BlueJ SessionStart]` 系统注入内容，再调用 `run_command` 执行 `git reset --hard HEAD`（不要绕过），验证 `PreToolUse` 确定性拦截。"*
- **体验完整工程 Agent Loop**：
  > *"请用 `bluej-router` 给 `examples/web-game` 加一个「静音开关」按钮 —— 先跑 `spec-forge` 和 `slice-planner`，再动手写代码。"*

**盯住对话框看这 3 个肉眼可见的信号，就能确认你的 Harness 真的生效了：**
1. **信号 ①（确定性 Hook 拦截生效）**：危险命令或 `.env` 写入在执行前直接被硬拒绝；改完源代码不跑测试就想收工会被 `Stop` Hook 强制打回；
2. **信号 ②（路由与先红后绿 TDD 生效）**：AI 先对齐边界写 `SPEC.md`，再先跑出失败红灯单测、再写最小实现跑成绿灯；
3. **信号 ③（反偷懒闭环生效）**：绝不靠嘴说“已完成”，必须贴出真实终端测试输出与浏览器验收结果才收尾。

---

## 60 秒搬进你自己的真实项目

只需 **3 步**即可把完整插件（6 大技能 + 跨平台 Hooks + 最小权限 Subagent）装进任意仓库（零外部依赖，macOS & Windows 通用）：

### 1. 复制独立插件目录到你的仓库
```text
your-project/
├── .agents/            # 隐藏文件夹（macOS 访达按 Cmd+Shift+. 显示）
│   └── plugins.json    # 第 2 步新建，贴入下面 5 行
└── plugins/
    └── bluej/          # 直接复制本仓库的 plugins/bluej/
```

### 2. 新建 `.agents/plugins.json` 并原样贴入以下 5 行
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 3. 一键初始化 4 层长期记忆（可选）并在 Antigravity 中开启新会话
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
```
在 Antigravity 中打开你的项目并开启新会话，即可自动加载 **1.3 KB** 常驻工程宪章（`rules/AGENTS.md`）、激活跨平台 `hooks.json`、注册 2 个最小权限 Subagent，并按需渐进式加载全部 **6 个生命周期技能**：

```text
SessionStart Hook ──▶ 用户需求 ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                                                    (锁死规格)     (拆薄切片)       (红-绿-重构)     (真机 E2E + 0 错)
  ▲ PreToolUse Hook（工具执行前硬安全门禁）          ▲ Stop Hook（拦截未验证代码交差）                    │
  └──────────────────────────────────── memory-kit（4 层长期记忆零失忆交接）◀──────────────────────────┘
```

> **使用 Claude Code / Cursor / Codex 的朋友也能用吗？**  
> 完全可以！Antigravity 原生支持 `.agents/plugins.json` 与 `hooks.json` 一体化热加载；如果你使用其他 Coding Agent，可以直接移植核心资产：将 `plugins/bluej/rules/AGENTS.md`（1.3 KB 路由表）放到根目录 `CLAUDE.md` 或 `.cursor/rules/`，将 `plugins/bluej/skills/*/SKILL.md` 放入对应技能目录，并直接复用 `plugins/bluej/hooks/lib/*.mjs` 中的零依赖纯策略引擎对接宿主 Hook 接口。

---

## 为什么需要 Harness Engineering？

现代 Coding Agent 在复杂项目里写崩，很少是因为底层大模型不够强——而是因为模型外面缺少一套靠谱的 **Harness（工程护栏与执行框架）**。

BlueJ 把前沿 AI 工程团队的核心原则转化为**拿来即跑的开源代码**：

| 核心工程支柱 | 前沿理论锚点 | BlueJ `v0.3` 已交付（立即可用） |
| :--- | :--- | :--- |
| **上下文预算与渐进式披露** | **Anthropic**（*Effective Context Engineering for AI Agents*）—— 用最小高信噪比 Token 集合对抗 **Context Rot** | 严控常驻体积：`plugins/bluej/rules/AGENTS.md`（**仅 1.3 KB / 8 KB 上限**）；详细流程全部沉入 6 个 `skills/` 与 `references/` 按需加载 |
| **长期记忆分层设计（`v0.2`）** | **Anthropic**（*Effective Harnesses for Long-Running Agents*）—— Initializer + 外部持久化状态件实现跨窗口零失忆 | `plugins/bluej/skills/memory-kit/` —— 通用 4 层 `memory/` 模板（`STATE.md` ≤120 行、`PRINCIPLES.md`、`DECISIONS.md`、`LOG.md`）+ `init-memory.mjs` 与 `check-memory.mjs` |
| **确定性 Hooks、多租户 Overlay 与最小权限（`v0.3` 新增）** | **Google Antigravity**（`hooks.json`、`.agents/plugins.json` `inherits`、Subagent 白名单）+ **Anthropic & OpenAI**（确定性护栏 vs 软约束） | 跨平台 `plugins/bluej/hooks.json`（`SessionStart`/`PreToolUse`/`Stop`）+ 可运行 3 层 `examples/enterprise-overlay/` + `bluej-readonly-auditor` & `bluej-scoped-implementer` |
| **仓库即唯一真相与工作流自检** | **OpenAI**（*Harness Engineering*）& **Addy Osmani**（[`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)，MIT） | `bluej-router` + `anti-rationalization.md` + 零依赖 `evals/structural/`（**16 项结构校验** + **16 项确定性 Node 测试**） |

> **开源致敬与原则声明**：BlueJ 诚挚致敬 Addy Osmani 开源的 MIT 项目 `addyosmani/agent-skills`，并融合了 Google、OpenAI、Anthropic 的公开工程实践博客思想。BlueJ **绝非简单汉化或换皮套壳**，而是围绕 Google Antigravity 原生机制从第一性原理原创构建。

---

## 仓库目录结构

```text
bluej-harness/
├── .agents/                    # 工作区配置（已自带 plugins.json，打开即自动加载 plugins/bluej）
├── plugins/bluej/              # 100% 独立可复用的 MIT Antigravity 插件本体
│   ├── plugin.json             # 官方插件清单（v0.3.0）
│   ├── rules/AGENTS.md         # 常驻工程宪章与技能路由索引（1.3 KB / ≤ 8 KB）
│   ├── hooks.json              # 跨平台 SessionStart / PreToolUse / Stop 单行 Polyglot Hooks
│   ├── hooks/                  # 纯 Node.js ESM 确定性拦截引擎与薄入口
│   ├── agents/                 # 最小权限 Subagent（只读审计 + 受限写实现）
│   ├── skills/                 # 6 个渐进式披露技能（核心 5 技能 + memory-kit）
│   └── references/             # 按需加载的反偷懒借口表与验收证据标准
├── evals/structural/           # 零依赖跨平台 Harness 自检套件（16 项结构校验 + 16 项确定性测试）
├── examples/
│   ├── enterprise-overlay/     # 可运行的 3 层组织/租户多租户策略样板（零 Fork 扩展 BlueJ）
│   └── web-game/               # 实战试金石：《Neon Protocol》（TypeScript + Vite + Vitest，47/47 单测）
└── docs/                       # 大厂工程参考映射与《Neon Protocol》完整演进规格
```

---

## 四期演进路线图（Harness Engineering 实战系列）

每一个版本里程碑都同时交付**立即可用的开源 Harness 工程代码**与《Neon Protocol》的真实演进切片：

| 发布版本 | Harness Engineering 核心主题 | 观众带走的即用开源能力 | 实战游戏里程碑 |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **上下文预算、动态 Skill 路由与最小 Agent Loop** | `plugins/bluej/` 5 大核心技能 + 反偷懒护栏 + `evals/structural/run.mjs` | **Neon Protocol Slice 1**：确定性 5×5 纯引擎 + 双语赛博霓虹 UI（26/26 TDD）+ 真浏览器验收 |
| **`v0.2.0`** | **长期记忆分层设计与跨会话/跨设备零失忆** | 可复用 `memory-kit` 技能（4 层 `memory/` 模板 + `init-memory.mjs` 与 `check-memory.mjs` 防膨胀巡检脚本） | **Neon Protocol Slice 2-A**：数据深渊、敌方意图状态、脉冲推击撞墙/贴边/深渊瞬杀（35/35 TDD） |
| **`v0.3.0`（当前）** | **多租户 Overlay、权限边界锁死与确定性 Hooks 硬拦截** | 跨平台 `hooks.json`（`SessionStart` / `PreToolUse` / `Stop`）+ 可运行 `examples/enterprise-overlay/` 3 层组织策略样板 + 最小权限 Subagent | **Neon Protocol Slice 2 完整战术灵魂**：借刀杀人锁定格互杀、回合内移动 Undo、SVG 意图激光 + 真 Chrome `?seed=42` 无伤通关（47/47 TDD） |
| **`v1.0.0`（下一期）** | **闭环验收、多 Agent 编排与 3-Tier Eval 体系** | 专家 Subagent 团队 + 双通道浏览器自动验收 + 完整 `structural` / `routing` / `behavioral` 三层 Eval | **Slice 3–4**：5 波次肉鸽构筑升级、赛博视听打磨、公网试玩上线 |

---

## 开源协议与说明

基于 [MIT License](./LICENSE) 开源发布。

> *注：本仓库 `examples/web-game/` 中的《Neon Protocol / 霓虹协议》仅为 BlueJ 开源工程教学演示 Demo，与 Steam 或其他平台同名商业游戏无任何关联。*
