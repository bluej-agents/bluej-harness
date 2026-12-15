# BlueJ Agentic Engineering Harness（蓝杰 Agent 工程护栏体系）

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 一套原生面向 **Google Antigravity**、跨平台（**macOS & Windows**）的开源 **Harness Engineering** 工程体系，在真实软件交付中实战淬炼并公开演进。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.2.0-22d3ee.svg)](#四期演进路线图harness-engineering-实战系列)
[![English README](https://img.shields.io/badge/Docs-English-0ea5e9.svg)](./README.md)

---

## 刚 Clone 完？3 分钟零门槛体验指南（小白首选）

**什么都不用拷，也不用先找其他项目！** 本仓库本身已经配置好 `.agents/plugins.json` 和 `plugins/bluej/`，Clone 下来即可零配置体验完整的 Agent Loop 护栏与实战游戏《Neon Protocol / 霓虹协议》。

```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```

### 第 1 步：验结构门禁与 `memory-kit` 测试 + 亲手搞一次破坏（30 秒，需 Node.js v20+ LTS）
```bash
node evals/structural/run.mjs
node --test evals/structural/memory-kit.test.mjs
```
- **预期输出**：**`13 passed, 0 failed (ALL GREEN)`** + **`6/6 passed`**（公开仓已剥离内部开发进度文档，因此为 13 项纯净开源校验——涵盖 `plugin.json` 白名单、8 KB 上下文预算、`memory-kit` 模板与脚本完整性、YAML Frontmatter、Markdown 断链、LF 换行、零本机绝对路径与零私有泄漏）。
- **推荐小实验（感受“机器守红线”）**：随便往 `plugins/bluej/rules/AGENTS.md` 里多粘贴 9 KB 废话（或写入一个本机绝对路径），再跑一遍 `node evals/structural/run.mjs`——你会亲眼看到脚本当场报红精准拦截！测完用 `git checkout -- plugins/bluej/rules/AGENTS.md` 一键还原即可。

### 第 2 步：30 秒体验 `v0.2.0` 全新 `memory-kit` 4 层长期记忆（macOS / Windows 一键复制即跑！）
直接在刚进入的 `bluej-harness` 根目录执行（零占位符，无需切目录）：
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```
- **预期输出（`7 passed, 0 failed`）**：自动生成 4 层 `memory/` 长期记忆大脑（`STATE.md` 硬锁 ≤120 行热态、`PRINCIPLES.md` 不可稀释原则、`DECISIONS.md` 唯一编号 ADR、`LOG.md` 情景归档）+ 根目录 **`AGENTS.md`**（由 `templates/AGENTS-coldstart.md` 自动生成的冷启动协议）。
- **推荐小实验（亲眼看防膨胀门禁红字拦截，macOS & Windows 通用）**：
  ```bash
  node -e "import('node:fs').then(fs => fs.appendFileSync('memory/STATE.md', '\n- filler'.repeat(125)))"
  node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
  ```
  看脚本当场报红拦下超行膨胀！测完用 `node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents --force` 一键重置干净。

### 第 3 步：运行纯引擎 TDD 单测 & 试玩《Neon Protocol》`v0.2`（1 分钟）
```bash
cd examples/web-game
npm install
npm test          # 35/35 Vitest 毫秒级全绿（Slice 1 + Slice 2-A 深渊/意图/脉冲推击）
npm run typecheck # tsc --noEmit（0 报错）
npm run build     # 纯静态生产打包
npm run dev       # 打开 http://localhost:5173/?seed=42（右上角支持 中文/EN 局中无损切换）
```
- **你可以顺手验证**：浏览器用 `?seed=42` 刷新 10 次，地图（含紫色**数据深渊**）与初始站位 **100% 一致可复现**；试着把贴边病毒撞向地图边界（`+1` 碰撞伤害秒杀）或推入紫色深渊（瞬间清除），也可以故意改坏 `src/engine/` 里一条边界判断再跑 `npm test`，看单测毫秒级抓出静默 Bug。

### 第 4 步：直接在本仓亲眼看 3 秒冷启动与 Agent Loop 真运转（2 分钟）
在 **Google Antigravity** 中直接打开刚 Clone 下来的 `bluej-harness` 文件夹、开启一个**新对话**：
- **体验 EP02 3 秒零失忆冷启动**（完成上面第 2 步后直接发送）：
  > *"请按 `AGENTS.md` 冷启动协议读取记忆三件套，简要汇报当前进度、核心原则与下一步计划。"*
  亲眼看 AI 自动依次读取 `memory/STATE.md` → `memory/PRINCIPLES.md` → `memory/DECISIONS.md`，3 秒恢复完整项目脑！
- **体验完整工程 Agent Loop**：
  > *"请用 `bluej-router` 给 `examples/web-game` 加一个「静音开关」按钮 —— 先跑 `spec-forge` 和 `slice-planner`，再动手写代码。"*

**盯住对话框看这 3 个肉眼可见的信号，就能确认你的 Agent Loop 真的生效了：**
1. **信号 ①（路由生效）**：AI 不会一上来就闷头乱改 5 个文件，而是主动停下来反问你对齐边界并更新 `SPEC.md`；
2. **信号 ②（退出门禁生效）**：进入编码后，终端先跑出一条失败的红灯 `FAIL` 单测，再写最小实现跑成绿灯 `PASS`；
3. **信号 ③（反偷懒与验证闭环生效）**：它绝不靠嘴说“我修好了”，而是贴出真实命令行输出与浏览器验收结果才收工。

---

## 60 秒搬进你自己的真实项目

在上面看懂 Agent Loop 怎么运转后，想把这套规则用到你自己平时的项目里，只需 **3 步**（零外部依赖，macOS & Windows 通用）：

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
在你的项目根目录运行这一行，即可生成项目专属的 `memory/` 4 层记忆与冷启动 `AGENTS.md`：
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
```
然后在 Antigravity 中打开你的项目并开启新会话。Antigravity 会自动发现 `plugins/bluej/`，加载精简的 **1.3 KB** 常驻工程宪章（`rules/AGENTS.md`），并将 **6 个生命周期技能**（含 `memory-kit`）注册为按需渐进式加载：

```text
用户需求 ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                             (锁死规格边界)   (拆薄垂直切片)     (红-绿-重构 TDD)  (真机 E2E + 0 报错)
                                                                                     │
                                            memory-kit（4 层长期记忆零失忆交接）◀──────┘
```

> **使用 Claude Code / Cursor / Codex 的朋友也能用吗？**  
> 完全可以！Antigravity 原生支持通过 `.agents/plugins.json` 热加载整套插件；如果你使用其他 Coding Agent，可以按各自约定目录直接移植：把 `plugins/bluej/rules/AGENTS.md`（1.3 KB 路由跳转表）移植到根目录的 `CLAUDE.md`（Claude Code）或 `.cursor/rules/`（Cursor），并把 `plugins/bluej/skills/*/SKILL.md` 放入 `.claude/skills/` 或 `.cursor/rules/`。

---

## 为什么需要 Harness Engineering？

现代 Coding Agent 在复杂项目里写崩，很少是因为底层大模型不够强——而是因为模型外面缺少一套靠谱的 **Harness（工程护栏与执行框架）**。

BlueJ 把前沿 AI 工程团队的核心原则转化为**拿来即跑的开源代码**：

| 核心工程支柱 | 前沿理论锚点 | BlueJ `v0.2` 已交付（立即可用） |
| :--- | :--- | :--- |
| **上下文预算与渐进式披露** | **Anthropic**（*Effective Context Engineering for AI Agents*）—— 用最小高信噪比 Token 集合对抗 **Context Rot（上下文腐烂）** | 严控常驻体积：`plugins/bluej/rules/AGENTS.md`（**仅 1.3 KB / 8 KB 上限**）；详细流程与检查清单全部沉入 6 个 `skills/` 与 `references/` 按需加载 |
| **长期记忆分层设计（`v0.2` 新增）** | **Anthropic**（*Effective Harnesses for Long-Running Agents*）—— Initializer + 外部持久化状态件实现跨上下文窗口零失忆接力 | `plugins/bluej/skills/memory-kit/` —— 通用 4 层 `memory/` 模板（`STATE.md` ≤120 行、`PRINCIPLES.md`、`DECISIONS.md`、`LOG.md`）+ `init-memory.mjs` 与 `check-memory.mjs` |
| **仓库即唯一真相与动态路由** | **OpenAI**（*Harness Engineering: Leveraging Codex in an Agent-First World*）—— `AGENTS.md` 只做“地图”而非大部头百科，把 Agent 失误转化为护栏升级信号 | 原生 `.agents/plugins.json` 热加载 + `bluej-router` 强制闭环 **Spec → Slice → TDD → Verify**（`spec-forge`、`slice-planner`、`tdd-builder`、`browser-verify`） |
| **反偷懒护栏与结构化自检** | **Addy Osmani**（[`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)，MIT）—— 反偷懒借口表与工作流 Eval | `plugins/bluej/references/anti-rationalization.md` + 零依赖 `evals/structural/run.mjs`（**13 项结构校验** + **6 项 `memory-kit` 测试**） |

> **开源致敬与原则声明**：BlueJ 诚挚致敬 Addy Osmani 开源的 MIT 项目 `addyosmani/agent-skills`，并融合了 Google、OpenAI、Anthropic 的公开工程实践博客思想。BlueJ **绝非简单汉化或换皮套壳**，而是围绕 Google Antigravity 原生机制（`AGENTS.md`、`plugins/`、渐进式 `skills/`、生命周期 `hooks.json`、独立 Subagents 与真浏览器验收）从第一性原理原创构建。

---

## 仓库目录结构

```text
bluej-harness/
├── .agents/                    # 工作区配置（已自带 plugins.json，打开即自动加载 plugins/bluej）
├── plugins/bluej/              # 100% 独立可复用的 MIT Antigravity 插件本体
│   ├── plugin.json             # 官方插件清单
│   ├── rules/AGENTS.md         # 常驻工程宪章与技能路由索引（1.3 KB / ≤ 8 KB）
│   ├── skills/                 # 6 个渐进式披露技能（核心 5 技能 + memory-kit）
│   └── references/             # 按需加载的反偷懒借口表与验收证据标准
├── evals/structural/           # 零依赖跨平台 Harness 结构自检套件（13 项校验 + 6 项 memory-kit 测试）
├── examples/web-game/          # 实战试金石：《Neon Protocol》（TypeScript + Vite + Vitest）
└── docs/                       # 大厂工程参考映射与《Neon Protocol》完整演进规格
```

---

## 四期演进路线图（Harness Engineering 实战系列）

每一个版本里程碑都同时交付**立即可用的开源 Harness 工程代码**与《Neon Protocol》的真实演进切片：

| 发布版本 | Harness Engineering 核心主题 | 观众带走的即用开源能力 | 实战游戏里程碑 |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **上下文预算、动态 Skill 路由与最小 Agent Loop** | `plugins/bluej/` 5 大核心技能 + 反偷懒护栏 + `evals/structural/run.mjs` | **Neon Protocol Slice 1**：确定性 5×5 纯引擎 + 双语赛博霓虹 UI（26/26 TDD）+ 真浏览器验收 |
| **`v0.2.0`（当前）** | **长期记忆分层设计与跨会话/跨设备零失忆** | 可复用 `memory-kit` 技能（4 层 `memory/` 模板 + `init-memory.mjs` 与 `check-memory.mjs` 防膨胀巡检脚本） | **Neon Protocol Slice 2-A**：数据深渊、敌方意图状态、脉冲推击撞墙/贴边/深渊瞬杀（35/35 TDD） |
| **`v0.3.0`（下一期）** | **多租户 Overlay、权限边界锁死与确定性 Hooks 硬拦截** | 跨平台 `hooks.json`（`SessionStart` / `PreToolUse` / `Stop`）+ 可运行 `examples/enterprise-overlay/` 组织策略样板 + 最小权限 Subagent | **Slice 2 完整战术灵魂**：借刀杀人锁定格互杀、Undo 撤销栈、SVG 意图激光 + `Stop` Hook 实机抓包 |
| **`v1.0.0`** | **闭环验收、多 Agent 编排与 3-Tier Eval 体系** | 专家 Subagent 团队 + 双通道浏览器自动验收 + 完整 `structural` / `routing` / `behavioral` 三层 Eval | **Slices 3–4**：5 波次肉鸽构筑升级、赛博视听打磨、公网试玩上线 |

---

## 开源协议与说明

基于 [MIT License](./LICENSE) 开源发布。

> *注：本仓库 `examples/web-game/` 中的《Neon Protocol / 霓虹协议》仅为 BlueJ 开源工程教学演示 Demo，与 Steam 或其他平台同名商业游戏无任何关联。*
