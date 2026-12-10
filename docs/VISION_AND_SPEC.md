# Vision & Specification — BlueJ 工作流愿景与实战游戏规格

---

## 第一部分：BlueJ Agentic Engineering Workflow 愿景

### 1.1 项目目标
打造一套**面向 Google Antigravity 原生深度优化、跨平台（Windows/macOS）、开源可演进的 Agentic 工程工作流体系**，解决 AI Coding 从“玩具 Demo”迈向“中大型可持续工程交付”的 4 大核心痛点：
1. **跨会话失忆与上下文腐烂（Context Rot）**：对话越长越糊涂、换会话或换电脑就重头再来。
2. **Agent 偷懒与虚假完成（Rationalization & Premature Completion）**：跳过边界条件、少写测试、没跑验证就声称“已完成”。
3. **验证停留在代码静态层**：缺少端到端真实运行、交互点击与视觉检查闭环。
4. **规则不可复用、难演进**：散落的一次性 Prompt 无法打包、无法测试（Eval）、无法在团队和企业内无痛扩展。

### 1.2 致敬与差异化对比（vs `addyosmani/agent-skills`）

> 明确致敬 Addy Osmani 开源的 `addyosmani/agent-skills`（MIT），我们吸收其“SDLC 生命周期 Skill 划分 + 反偷懒借口表 + 三层 Eval 测试工作流”的优秀思想，并在 Antigravity 原生能力上做出以下差异化演进：

| 关键维度 | `addyosmani/agent-skills` | BlueJ Agentic Engineering Workflow |
| :--- | :--- | :--- |
| **宿主适配定位** | 跨多工具通用（偏 Claude Code 命令习惯） | **Antigravity First**：深度适配 `AGENTS.md`、原生 `plugins/`、`hooks.json`、Subagents 与内置 Browser |
| **质量门禁机制** | 以 Markdown 软规则与反偷懒表格为主 | **软硬双保险**：反偷懒借口表 + 跨平台 Node.js `hooks.json` 确定性硬拦截（`PreToolUse` / `Stop` / `SessionStart`） |
| **分发与企业定制** | 目录/CLI 散装拷贝 | **标准化 Antigravity Plugin**（`plugins/bluej/`）+ `.agents/plugins.json` 团队共享与 B 端企业 Overlay 叠加扩展 |
| **端到端 UI 验收** | 外部 DevTools / Playwright 集成 | **内置 Browser Subagent 闭环**：确定性种子自动试玩、控制台零报错断言与截屏视觉检查 |
| **跨设备长记忆** | 未内建跨机交接体系 | **4 层零失忆机制**：精简开机协议 + 分层 `docs/` 知识库 + `/session-handoff` 技能与跨平台自检脚本 |
| **演进方式** | 完整 24+ 技能目录起步 | **精炼实战派**：从最小核心起步，经由真实网页小游戏从 0 到 1 实战迭代，每条规则都有真实战例支撑 |

---

## 第二部分：实战试金石规格 — 《Neon Protocol / 霓虹协议》

### 2.1 选型定位
- **项目目录**：`examples/web-game/`
- **游戏名称**：**Neon Protocol（霓虹协议）**
- **类型**：5×5 赛博霓虹风 **回合制战术网格 Roguelike**（灵感融合 *Into the Breach* 的“敌方意图预告 + 推击连锁”爽感与轻度肉鸽构筑）
- **为什么最适合作为 BlueJ 试金石**：
  1. **高可玩性 & 强策略爽感**：每步都是微型战术解谜，5–8 分钟一局，极具重玩价值，拿得出手给开源用户和视频观众直接试玩。
  2. **极佳的工程测试靶子**：核心规则是纯函数确定性状态机（网格坐标、推击连锁、撞墙加伤、借刀杀人、回合结算），完美压测 Spec 编写、垂直切片、Vitest TDD 与架构重构。
  3. **Antigravity 内置 Browser 黄金验收对象**：支持确定性种子 URL（`?seed=42`）+ 清晰可定位的 DOM/Canvas 交互网格，Browser Subagent 可以稳定执行自动点击、连招验证、数值断言和视觉截屏，大幅提升自动化验收可靠性与录屏观赏性。

### 2.2 核心玩法循环（Core Loop）
1. **战场设定**：5×5 霓虹数据网格，包含普通格、障碍防火墙（撞击可造成额外伤害）、数据深渊（推入即秒杀）以及需要守护的 **核心服务器节点（Core Nodes）**。
2. **敌方意图完全预告（Telegraphed Intent）**：每回合开始，所有入侵病毒（Enemy Units）明确亮出本回合的攻击方向/锁定格（激光线、近战冲锋、范围爆破）。
3. **玩家战术行动（Move + Protocol Action）**：
   - 玩家操控赛博机甲（Vanguard Unit），每回合拥有 **移动 + 1 次协议技能**（支持回合内撤销移动 Undo）。
   - **灵魂机制——推击连锁（Push & Chain）**：
     - 把病毒推撞到墙壁或另一只病毒 → 双方额外承受撞击伤害；
     - 把病毒推入数据深渊 → 瞬间清除；
     - **借刀杀人（Friendly Fire Bait）**：把 A 病毒推到 B 病毒已锁定的激光攻击路径上，等敌方回合结算时让 B 亲自消灭 A！
4. **敌方结算与波次推进**：按行动序依次触发敌方预告攻击；清光当前波次或撑过指定回合数即进入**协议升级（3 选 1 肉鸽模块）**（例如：推击距离 +1、连锁雷电扩散、瞬移换位、护盾充能）。
5. **胜负条件**：成功守住 5 波（含第 5 波 Boss 病毒）且至少保留 1 个核心服务器节点即通关；核心节点全部损毁或机甲归零则败北，展示本局战术评分（击杀、借刀次数、无伤波次）并支持一键重开。

### 2.3 垂直切片演进计划（Vertical Slices）
> 详细实现级 Spec 将在 v0.1 使用 BlueJ 的 `spec-forge` 与 `slice-planner` 正式产出，此处锁定顶层切片轮廓：

| 切片 | 目标交付 | 重点检验的 BlueJ 能力 |
| :--- | :--- | :--- |
| **Slice 1: 可玩骨架** | 5×5 网格渲染、确定性 Seed、机甲移动/基础攻击、1 种基础病毒、回合切换与胜负判定 | `spec-forge` + `slice-planner` + `tdd-builder`（纯状态机 TDD）+ 首次 `browser-verify` |
| **Slice 2: 战术灵魂** | 敌方意图预告连线、推击/撞墙/连撞/深渊秒杀/借刀杀人完整连锁引擎、回合内 Undo | 边界条件反偷懒验证、复杂状态机单测、`diff-reviewer` 重构精简 |
| **Slice 3: 肉鸽循环** | 3 种差异化病毒 + 5 波次递增 + 波次间 3 选 1 协议升级系统 + 战绩结算面板 | 跨文件架构演进、`playtester` Subagent 体验压测、确定性多波次回归测试 |
| **Slice 4: 霓虹打磨** | 赛博霓虹视觉主题、受击震屏/激光粒子/伤害飘字、Web Audio 合成音效（含静音开关）、桌面与移动端响应式适配 | `browser-verify` 视觉截屏回归、`auditor` 性能/无障碍审计、开源演示版发布 |

### 2.4 技术约束与验收基线
- **前端技术栈**：TypeScript + Vite + Vitest（零重型游戏引擎黑盒，逻辑层 `engine/` 与渲染层 `ui/` 严格分离）。
- **零后端纯前端**：支持 `npm run build` 打包为纯静态站点，可一键部署到 GitHub Pages / Netlify / Vercel 供观众试玩。
- **验收底线**：
  - 核心引擎所有规则 100% 由 Vitest 覆盖且全绿；
  - Antigravity 内置 Browser 在 `?seed=42` 下执行自动化点击链路，控制台 `0 errors`，关键页面截图人工/自动复核无布局错位。
