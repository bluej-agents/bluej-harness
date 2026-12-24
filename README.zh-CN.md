# BlueJ Agentic Engineering Harness（蓝杰 Agent 工程护栏体系）

<p align="center">
  <a href="./README.md">English</a> | <strong>简体中文</strong>
</p>

> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 一套原生面向 **Google Antigravity**、跨平台（**macOS & Windows**）的开源 **Harness Engineering** 工程体系，在真实软件交付中实战淬炼并公开演进。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release: v1.0.0](https://img.shields.io/badge/Release-v1.0.0-22d3ee.svg)](#四期演进路线图第一季全量交付)
[![在线试玩 Neon Protocol](https://img.shields.io/badge/在线试玩-Neon%20Protocol-f43f5e.svg)](https://fuseintellect.com/neonprotocol/)
[![主页 FuseIntellect](https://img.shields.io/badge/主页-FuseIntellect-0ea5e9.svg)](https://fuseintellect.com/)
[![English README](https://img.shields.io/badge/Docs-English-38bdf8.svg)](./README.md)

> 🎮 **立即在线试玩实战试金石**：[**《Neon Protocol / 霓虹协议》（5×5 赛博霓虹回合制战术肉鸽）**](https://fuseintellect.com/neonprotocol/) —— 纯静态免登录即玩，支持局中无损 `中文/EN` 切换（[确定性种子 `?seed=42` 演示局](https://fuseintellect.com/neonprotocol/?seed=42)）。

---

## 为什么需要 Harness Engineering？

现代 Coding Agent 在复杂项目里写崩，很少是因为底层大模型不够强——而是因为模型外面缺少一套靠谱的 **Harness（工程护栏与执行框架）**。

BlueJ `v1.0.0` 把前沿 AI 工程团队的核心原则转化为**零第三方依赖、拿来即跑的开源代码**，让你 60 秒就能装进自己的真实代码库：

| 四大核心工程支柱 | 前沿理论锚点 | BlueJ `v1.0.0` 已交付（立即可用） |
| :--- | :--- | :--- |
| **1. 上下文预算与动态路由** | **Anthropic**（*Effective Context Engineering*）& **OpenAI**（*Harness Engineering*）—— 用最小高信噪比常驻规则与渐进式披露对抗 **Context Rot** | 精简常驻宪章 `plugins/bluej/rules/AGENTS.md`（**仅 1.3 KB / 8 KB 上限**）+ `bluej-router` 驱动 **Spec → Slice → TDD → Verify** 闭环（`spec-forge`、`slice-planner`、`tdd-builder`、`browser-verify`） |
| **2. 长期记忆分层设计** | **Anthropic**（*Effective Harnesses for Long-Running Agents*）—— 跨会话、跨设备 3 秒零失忆续接 | 独立可复用 `memory-kit` 技能（4 层记忆模板 `STATE` / `PRINCIPLES` / `DECISIONS` / `LOG` + 跨平台一键初始化 `init-memory.mjs` 与防膨胀巡检 `check-memory.mjs`） |
| **3. 多租户隔离与确定性 Hooks 硬拦截** | **OpenAI / 企业级治理** —— 单靠软提示词无法守住安全与权限边界 | 跨平台单行 Polyglot `hooks.json`（`SessionStart` / `PreToolUse` / `Stop`，兼容 Windows `cmd /c` 与 macOS/Linux 非登录 Shell `nvm`/`fnm`/`volta`/`asdf`/`mise`/Homebrew）+ 零 Fork 3 层多租户样板 [`examples/enterprise-overlay/`](./examples/enterprise-overlay/README.md) |
| **4. 多 Agent 编排、双通道真浏览器验收与 3-Tier Eval** | **Anthropic**（*Evaluator–Optimizer*）& **Addy Osmani**（[`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills)，MIT）—— 最小权限评审与工作流自动化评测 | 4 角色最小权限专家 Subagent（`bluej-readonly-auditor`、`bluej-diff-reviewer`、`bluej-playtester`、`bluej-scoped-implementer`）+ 双通道 Fail-Closed `browser-verify`（内置 Browser → Chrome DevTools MCP → 零依赖原生 Node CDP `cdp-smoke.mjs`）+ **3 层 Eval 套件**（`structural` / `routing` / `behavioral`） |

> **开源致敬与原则声明**：BlueJ 诚挚致敬 Addy Osmani 的 MIT 开源项目 `addyosmani/agent-skills`，并融合了 Google、OpenAI、Anthropic 的公开工程实践博客思想（完整映射见 [`docs/REFERENCES.md`](./docs/REFERENCES.md)）。BlueJ **绝非简单汉化或换皮套壳**，而是围绕 Google Antigravity 原生机制从第一性原理原创构建，MIT 完整开源、**零功能阉割**。

---

## 60 秒快速上手：克隆体验并把 BlueJ `v1.0.0` 装进你的项目

零外部运行依赖（仅需 Node.js v20+ LTS），支持 macOS 与 Windows：

### 1. 克隆本仓库
```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```
*（想先一键验货再复制？本仓库已默认注册 `plugins/bluej/`，克隆后直接跑 `node evals/run-all.mjs` 即可！）*

### 2. 复制独立插件目录到你自己的仓库
```text
your-project/
├── .agents/            # 隐藏点文件夹（macOS 访达可按 Cmd+Shift+. 显示）
│   └── plugins.json
└── plugins/
    └── bluej/          # 直接复制本仓库的 plugins/bluej/
```

### 3. 用工作区相对路径注册插件（`.agents/plugins.json`）
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 4. 在 Antigravity 中打开项目并开启全新会话
Antigravity 会自动发现 `plugins/bluej/`，激活跨平台 `SessionStart` / `PreToolUse` / `Stop` 硬拦截 Hooks，加载 **1.3 KB** 精简工程宪章，原生挂载全部 **4 个最小权限专家 Subagent**，并按需注册 **6 个渐进式技能**：

```text
用户需求 ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                             (锁死规格边界)   (拆薄垂直切片)     (红-绿-重构)     (双通道真机验收)
                                   │                               │                 │
                                   ▼                               ▼                 ▼
                              memory-kit                 bluej-diff-reviewer   bluej-playtester
                            (4层跨会话记忆)             bluej-readonly-auditor  (无源码写权限)
```

直接这样向 Antigravity 下指令体验：
> *"请用 `bluej-router` 规划并开发 `<你的功能>` —— 先跑 `spec-forge` 和 `slice-planner`，再按 `tdd-builder` 与 `browser-verify` 验证，最后让 `bluej-diff-reviewer` 做纯只读评审。"*

10 秒为任意项目初始化 4 层长期记忆：
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```

更多插件清单、Subagent 工具白名单与双 OS Hook 说明见 [`plugins/bluej/README.md`](./plugins/bluej/README.md)。

> **正在使用 Claude Code、Cursor 或 Codex？**  
> 尽管 `.agents/plugins.json` 热加载与 `hooks.json` 载荷格式面向 Antigravity 原生构建，核心体系（`1.3 KB AGENTS.md` 路由地图 + 渐进式 `SKILL.md` + `hooks/lib/` 纯 Node.js 策略引擎 + 3-Tier `evals/`）均为纯 Markdown 与零依赖 Node.js——可将路由地图迁至 `CLAUDE.md`（技能放 `.claude/skills/`）或 `.cursor/rules/`，并将 `hooks/lib/*.mjs` 接入对应宿主的 Hook 配置。

---

## 在线试玩与实战试金石：《Neon Protocol / 霓虹协议》（`v1.0.0`）

BlueJ 的每一条规则、Hook、Subagent 边界和 Eval 都不是纸上谈兵，全部在 [`examples/web-game/`](./examples/web-game/README.md) 的真实网页游戏研发中淬炼而成：

- **公网在线试玩**：[**https://fuseintellect.com/neonprotocol/**](https://fuseintellect.com/neonprotocol/)（确定性演示种子：[`?seed=42`](https://fuseintellect.com/neonprotocol/?seed=42)）
- **核心玩法与完成度**：5 波次递增肉鸽循环（Drone / Sniper / Brute + 第 5 波具备 `Pit Guard` 防深渊秒杀护盾的 Boss）、敌方锁定意图与 SVG 激光连线、推击撞墙 / 互撞 / 深渊秒杀 / 借刀杀人连锁、攻击前无限次移动 Undo、波次间 3 选 1 肉鸽升级（6 卡池：`Phase Swap` / `Arc Chain` / `Kinetic Overdrive` 等）、零音频素材 Web Audio 合成音效、S/A/B/C 战绩评级、无损 `中文/EN` 切换及桌面/移动端响应式适配。

### 1. 运行 3-Tier Harness 自动化评测套件（Node.js v20+ LTS）
```bash
# 一键运行全部 3 层 Eval（结构 / 路由 / 行为反偷懒）
node evals/run-all.mjs

# 运行全部 29 项确定性 Node.js 单元测试（覆盖 Hooks、多租户 Overlay、memory-kit、CDP、路由与行为审计；macOS / Linux / Windows 通用单行）
node --test evals/structural/memory-kit.test.mjs evals/structural/hooks-and-overlay.test.mjs evals/structural/browser-verify.test.mjs evals/routing/routing.test.mjs evals/behavioral/behavioral.test.mjs
```
预期全绿指标：
- **Tier 1 结构门禁（Structural）**：`0 failed (ALL GREEN)`（公开仓 `17 passed`，含可选根目录 `AGENTS.md` 与 `docs/STATUS.md` 时为 `19 passed`）
- **Tier 2 路由评测（Routing）**：`96.2% Top-1 | 100.0% canonical | 0 false triggers`
- **Tier 3 行为评测（Behavioral）**：`9/9 pass precision | 9/9 fail recall`（直连真实 `PreToolUse` / `Stop` Hook 引擎，并支持 `--transcript <jsonl>` 实机审计）

### 2. 本地运行《Neon Protocol》单测与开发预览
```bash
cd examples/web-game
npm install
npm test          # 67/67 Vitest 全绿（12 个测试套件：纯引擎 + UI/双语/SVG/音效）
npm run typecheck # tsc --noEmit（0 报错）
npm run build     # 纯静态生产打包至 dist/（gzip 约 27 KB）
npm run dev       # 打开 http://localhost:5173/?seed=42
```

---

## 企业级 Enterprise Overlay 与 B 端工作流定制

BlueJ 坚持 **完整 MIT 开源核心 × 企业叠加层（Open Core + Enterprise Overlay）** 架构——开源版 100% 完整无阉割，同时从第一天起通过 Antigravity 原生 `.agents/plugins.json` 继承机制预留无侵入式三层叠加能力，**企业无需 Fork 上游代码**即可叠加内部安全与工程规范：

```text
Layer 1: BlueJ Core 上游开源核心（plugins/bluej/ — MIT）
   └── 通用 SDLC Skills + memory-kit + 反偷懒护栏 + 跨平台 Hooks + 4 角色专家 Subagents
         ▲ 通过相对路径 .agents/plugins.json 无侵入继承（零 Fork）
Layer 2: Enterprise Overlay 企业定制插件（可运行样板见 examples/enterprise-overlay/）
   └── 企业代码与安全宪章 + 不可被租户提示词覆写的 PreToolUse 硬拦截 Hook + 内部系统 MCP
         ▲
Layer 3: 业务仓库 / 租户工作区（.agents/plugins.json）
   └── 自动继承 Layer 1 + Layer 2，按高敏/常规安全级别锁死跨租户写入与高危操作边界
```

完整可运行的多租户权限样板（`payments-service` 高敏层 vs `marketing-site` 常规层）见 [`examples/enterprise-overlay/README.md`](./examples/enterprise-overlay/README.md)。

### B 端企业工作流定制与团队转型陪跑
如果你的研发团队希望在内部代码库与合规要求下落地工业级 Agentic / Harness Engineering，欢迎联系洽谈 **Enterprise Overlay 深度定制**：
- **私有安全与合规门禁 Hook**：针对敏感凭证、跨仓写入隔离、生产变更审批与合规审计的确定性 `PreToolUse` / `Stop` 硬拦截。
- **组织级架构规范与 Skill Overlay**：零 Fork 封装团队内部编码规范、评审 Rubric 与专属技术栈工作流插件。
- **企业内部工具链 MCP 集成**：安全接入企业 CI/CD、Jira/Linear、内部文档库与飞书/钉钉/企微审批流。
- **研发团队 Agentic 工程转型陪跑**：帮助团队从零散 Vibe Coding 升级为具备 3-Tier Eval 度量的稳定工程闭环。

- **商务联系邮箱**：[bluej@fuseintellect.com](mailto:bluej@fuseintellect.com)
- **平台主页与更多 AI 应用**：[https://fuseintellect.com/](https://fuseintellect.com/)（*FuseIntellect · 由 bluej 制作*）

---

## 仓库目录结构

```text
bluej-harness/
├── .agents/
│   └── plugins.json               # 相对路径注册 plugins/bluej（克隆即吃自己狗粮）
├── plugins/bluej/                 # 100% 独立可复用的 MIT Antigravity 插件本体（v1.0.0）
│   ├── plugin.json                # 官方插件清单
│   ├── rules/AGENTS.md            # 常驻工程宪章与技能路由索引（≤ 8 KB）
│   ├── skills/                    # 6 个渐进式披露技能（router/spec/slice/tdd/browser-verify/memory-kit）
│   ├── agents/                    # 4 个最小权限专家 Subagents（auditor/reviewer/playtester/implementer）
│   ├── hooks.json & hooks/        # 跨平台单行 Polyglot 生命周期硬拦截 Hooks
│   └── references/                # 按需加载的反偷懒借口表与验收证据标准
├── evals/                         # 零依赖跨平台 3-Tier Harness 评测套件
│   ├── run-all.mjs                # 三层统一评分总入口
│   ├── structural/                # Tier 1：清单、预算、Hooks、Subagents、Overlay 与插件隔离门禁
│   ├── routing/                   # Tier 2：实时解析 Frontmatter 测路由准确率与描述冲突
│   └── behavioral/                # Tier 3：高压反偷懒场景、真实 Hook 联调与实机 transcript 审计
├── examples/
│   ├── web-game/                  # 实战试金石：《Neon Protocol》v1.0.0（TypeScript + Vite + Vitest）
│   └── enterprise-overlay/        # 可运行 3 层多租户 Enterprise Overlay 权限样板
└── docs/                          # 公开参考架构与大厂工程实践映射
    ├── REFERENCES.md              # Google / OpenAI / Anthropic 官方博客模块映射
    └── VISION_AND_SPEC.md         # 项目愿景、Addy 对比与《Neon Protocol》游戏规格
```

---

## 四期演进路线图（第一季全量交付）

第一季 4 期长视频对应的全部开源工程代码与《Neon Protocol》实战切片均已闭环交付：

| 发布版本 | Harness Engineering 核心主题 | 观众带走的即用开源能力 | 实战游戏里程碑 |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **上下文预算、动态 Skill 路由与最小 Agent Loop** | `plugins/bluej/` 5 大核心技能 + 反偷懒护栏 + `evals/structural/run.mjs` | **Slice 1**：确定性 5×5 纯引擎 + 双语赛博霓虹 UI（26/26 TDD）+ 真浏览器验收 |
| **`v0.2.0`** | **长期记忆分层设计与跨会话/跨设备零失忆** | 可复用 `memory-kit` 技能（4 层记忆模板 + `init-memory.mjs` 与 `check-memory.mjs`） | **Slice 2-A**：数据深渊、敌方意图预告与 4 分支 `Pulse Push` 推击碰撞引擎（35/35 TDD） |
| **`v0.3.0`** | **多租户 Overlay、权限边界锁死与确定性 Hooks 硬拦截** | 跨平台 Polyglot `hooks.json`（`SessionStart` / `PreToolUse` / `Stop`）+ `examples/enterprise-overlay/` + 最小权限 Subagent | **Slice 2-B**：锁定意图借刀杀人、Undo 撤销栈与 SVG 激光瞄准连线（47/47 TDD） |
| **`v1.0.0`（最新）** | **闭环验收、多 Agent 编排与 3-Tier Eval 体系** | 4 角色专家 Subagent 团队 + 双通道 Fail-Closed `browser-verify`（`cdp-smoke.mjs`）+ 完整 `structural` / `routing` / `behavioral` 三层 Eval | **Slice 3–4**：5 波次肉鸽、Boss `Pit Guard`、3 选 1 升级（6 卡池）、Web Audio 合成音效、67/67 TDD 与[公网试玩](https://fuseintellect.com/neonprotocol/) |

---

## 开源协议与说明

基于 [MIT License](./LICENSE) 开源发布。

> *说明：`examples/web-game/` 中的《Neon Protocol / 霓虹协议》是专为 BlueJ 打造的开源工程教学试金石 Demo，与 Steam 或其他平台上的同名商业游戏无任何关联。*
