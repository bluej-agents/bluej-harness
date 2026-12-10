# Big-Tech Engineering References — 大厂官方工程博客与 BlueJ 映射索引

> 本索引将 Google / OpenAI / Anthropic 及社区标杆的 Agentic / Harness Engineering 官方工程思想，与 BlueJ 第一季 4 期长视频及对应可运行开源模块建立 1:1 映射，确保每期视频“有前沿理论深度，更有落地代码实证”。

---

## 1. 四大核心支柱 × 大厂官方文章 × BlueJ 模块对照表

| Harness 核心支柱 | 代表官方博客 / 工程实践 | 提炼的核心工程原则 | BlueJ 对应开源模块 & 实操期数 |
| :--- | :--- | :--- | :--- |
| **上下文按需调度 & 动态路由** | • **OpenAI**: *Harness Engineering: Leveraging Codex in an Agent-First World*<br>• **Anthropic**: *Effective Context Engineering for AI Agents*<br>• **Google / Addy Osmani**: *agent-skills* & Antigravity Rules Budget | • 仓库即唯一真相（Repository as System of Record），`AGENTS.md` 只放极简地图而非大部头说明书<br>• 防御 Context Rot：用渐进式披露（Progressive Disclosure）按需加载 Skill 与参考表，严格控制常驻 Token 预算<br>• 用结构化 Linter/Eval 守住架构与预算红线 | **EP01 (`v0.1.0`)**<br>• `plugins/bluej/rules/AGENTS.md`（≤8 KB）<br>• `plugins/bluej/skills/bluej-router/` 及 5 核心 Skill<br>• `plugins/bluej/references/anti-rationalization.md`<br>• `evals/structural/run.mjs` |
| **长期记忆分层设计** | • **Anthropic**: *Effective Harnesses for Long-Running Agents*<br>• **Anthropic**: *Effective Context Engineering for AI Agents*（Structured Note-Taking / Compaction） | • 跨上下文窗口的长时程任务必须依靠外部持久化状态件（Initializer + Progress Artifact），绝不能靠单条超长聊天记录硬撑<br>• 按读写频率与不变性将记忆分层：热态工作记忆（严控行数）× 不可稀释原则记忆 × ADR 决策记忆 × 情景归档记忆<br>• 每次任务收口强制整理与巡检，防止记忆文件自身腐烂 | **EP02 (`v0.2.0`)**<br>• `plugins/bluej/skills/memory-kit/`（通用 4 层记忆模板 + 一键初始化 + 交接防膨胀脚本）<br>• 本仓库 `docs/` 六件套与 `session-handoff` 为其真实母版 |
| **多租户隔离 & 权限边界锁死** | • **Google / Antigravity**: Native Plugin Architecture, `.agents/plugins.json` Overlay & 6-Event `hooks.json`<br>• **Anthropic & OpenAI**: Deterministic Guardrails vs Prompt-Only Soft Constraints & Least-Privilege Sandboxing | • 软提示词只能防“健忘”，防“越权/偷懒/误操作”必须靠确定性代码门禁（Lifecycle Hooks）<br>• 组织/租户级强制策略必须与下层业务项目物理隔离，通过 Overlay 叠加且下层 Prompt 无法覆写<br>• 最小权限原则：区分只读审计/评审 Agent 与受限写权限执行 Agent，工具与文件边界显式锁死 | **EP03 (`v0.3.0`)**<br>• `plugins/bluej/hooks.json` & `hooks/*.mjs`（`SessionStart` / `PreToolUse` / `Stop`）<br>• `examples/enterprise-overlay/`（组织/租户级策略叠加样板）<br>• 只读 vs 受限写 Subagent 隔离 |
| **闭环验证、多 Agent 编排 & Eval 体系** | • **Anthropic**: *Building Effective Agents*（Workflows vs Agents, Orchestrator-Workers, Evaluator-Optimizer）<br>• **OpenAI**: Eval-Driven Development & Harness Garbage Collection<br>• **Addy Osmani**: 3-Tier Skill Evals | • 优先用可组合、确定性高的工作流模式（路由、评估-优化闭环、分工 Subagent），而非黑盒自由自治<br>• 单测绿灯 ≠ 端到端可用：UI 与交互必须经过真实浏览器与视觉验收闭环<br>• 把 Agent 工作流本身当软件测试：Structural（结构）+ Routing（路由）+ Behavioral（防偷懒行为）三层 Eval | **EP04 (`v1.0.0`)**<br>• `plugins/bluej/agents/`（Reviewer / Playtester / Auditor）<br>• 双通道 `browser-verify`（内置 Browser + Chrome DevTools MCP 兜底）<br>• `evals/structural/` + `evals/routing/` + `evals/behavioral/` |

---

## 2. 视频口播引用纪律

1. **严禁空谈概念**：每期引用大厂工程博客时，只提炼 1–2 个能直接映射到本仓库真实代码的硬核原则，紧接着切屏展示对应代码与实战游戏实跑结果。
2. **明确开源致敬**：在 EP01 与公开仓库 `README.md` 明确致敬 `addyosmani/agent-skills`（MIT）及 Google / OpenAI / Anthropic 的公开工程分享，同时讲清 BlueJ 的原创差异化整合价值。
