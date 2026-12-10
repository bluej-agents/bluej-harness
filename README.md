# BlueJ Agentic Engineering Harness

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

> **From Vibe Coding to Industrial-Grade Agent Loops** — an open-source, cross-platform (**macOS & Windows**) **Harness Engineering** system built natively for **Google Antigravity**, forged in public through real software delivery.
>
> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 原生面向 **Google Antigravity**、跨平台（macOS & Windows）的开源 **Harness Engineering** 体系，通过真实软件交付实战淬炼而成。👉 [阅读完整中文文档](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.1.0-22d3ee.svg)](#4-release-roadmap-harness-engineering-series)
[![中文文档](https://img.shields.io/badge/文档-简体中文-0ea5e9.svg)](./README.zh-CN.md)

---

## Why Harness Engineering?

Modern coding agents rarely fail because the underlying LLM is too weak — they fail because the **harness** around the model is missing.

BlueJ turns principles from leading AI engineering research into **copy-and-run code** you can drop into any real repository today:

| Engineering Pillar | Research Inspiration | What BlueJ Ships in `v0.1` (Ready Now) |
| :--- | :--- | :--- |
| **Context Budgeting & Progressive Disclosure** | **Anthropic** (*Effective Context Engineering for AI Agents*) — fighting *Context Rot* by curating the smallest set of high-signal tokens | Strict size cap: `plugins/bluej/rules/AGENTS.md` (**1.3 KB / 8 KB cap**); detailed procedures & checklists load on demand via `skills/` and `references/` |
| **Repository as System of Record & Dynamic Routing** | **OpenAI** (*Harness Engineering: Leveraging Codex in an Agent-First World*) — `AGENTS.md` as a map, treating agent failures as harness signals | Native `.agents/plugins.json` hot-loading + `bluej-router` enforcing **Spec → Slice → TDD → Verify** (`spec-forge`, `slice-planner`, `tdd-builder`, `browser-verify`) |
| **Anti-Rationalization & Structural Self-Testing** | **Addy Osmani** ([`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills), MIT) — excuse tables & workflow evals | `plugins/bluej/references/anti-rationalization.md` + zero-dependency `evals/structural/run.mjs` (**12 deterministic structural, budget & isolation checks**) |

> **Attribution & Open-Source Ethos**: BlueJ gratefully draws inspiration from Addy Osmani's MIT-licensed `addyosmani/agent-skills` and the public engineering blogs of Google, OpenAI, and Anthropic. BlueJ is **not** a reskin or translation — it is built from first principles around Antigravity's native primitives (`AGENTS.md`, `plugins/`, progressive `skills/`, lifecycle `hooks.json`, isolated subagents, and live browser verification).

---

## 60-Second Quick Start: Use BlueJ `v0.1` in Your Own Project

You can drop `plugins/bluej/` into **any** existing repository on macOS or Windows with zero external dependencies:

### 1. Copy the standalone plugin into your repo
```text
your-project/
├── .agents/
│   └── plugins.json
└── plugins/
    └── bluej/          # copy from this repo's plugins/bluej/
```

### 2. Register it with a workspace-relative path (`.agents/plugins.json`)
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 3. Open your project in Antigravity and start a new session
Antigravity automatically discovers `plugins/bluej/`, loads the lean **1.3 KB** engineering charter (`rules/AGENTS.md`), and registers all 5 lifecycle skills for progressive on-demand loading:

```text
User Request ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                                  (Lock Spec)    (Thin Slices)    (RED-GREEN-REFACTOR) (Live E2E + 0 Errors)
```

Try prompting Antigravity:
> *"Use `bluej-router` to plan and build `<your feature>` — start with `spec-forge` and `slice-planner` before writing code."*

---

## Try This Repository & Proving Ground (`Neon Protocol`)

Every rule and skill in BlueJ is battle-tested against a real playable web game in `examples/web-game/`: **Neon Protocol** (a 5×5 cyber-neon turn-based tactical grid roguelike).

### 1. Run the Harness Structural Eval Suite (requires Node.js v20+ LTS)
```bash
node evals/structural/run.mjs
```
Expected output: **`12 passed, 0 failed (ALL GREEN)`** — verifying plugin manifest validity, context-budget caps, YAML frontmatter, markdown links, LF line endings, zero local absolute paths, and strict plugin isolation.

### 2. Run the `Neon Protocol` Slice 1 Test Suite & Play Locally
```bash
cd examples/web-game
npm install
npm test          # 26/26 Vitest tests (20 pure engine + 6 UI i18n/SVG)
npm run typecheck # tsc --noEmit (0 errors)
npm run build     # Pure static production bundle
npm run dev       # Open http://localhost:5173/?seed=42
```

---

## Repository Layout

```text
bluej-harness/
├── .agents/                    # Workspace config (dogfoods plugins/bluej via plugins.json)
├── plugins/bluej/              # 100% standalone, reusable MIT Antigravity Plugin
│   ├── plugin.json             # Official plugin manifest
│   ├── rules/AGENTS.md         # Always-on charter & skill routing index (<= 8 KB)
│   ├── skills/                 # 5 progressive-disclosure lifecycle skills
│   └── references/             # On-demand anti-rationalization & evidence standard
├── evals/structural/           # Zero-dependency cross-platform harness self-tests
├── examples/web-game/          # Proving ground: Neon Protocol (TypeScript + Vite + Vitest)
└── docs/                       # Big-Tech engineering reference map & Neon Protocol full roadmap
```

---

## 4-Release Roadmap (Harness Engineering Series)

Each milestone delivers **immediately runnable open-source harness capabilities** alongside a playable evolution of `Neon Protocol`:

| Release | Harness Engineering Focus | What You Unlock & Take Home | Proving Ground Milestone |
| :--- | :--- | :--- | :--- |
| **`v0.1.0` (Current)** | **Context Budgeting, Dynamic Skill Routing & Agent Loop** | `plugins/bluej/` core 5 skills + anti-rationalization guard + `evals/structural/run.mjs` | **Neon Protocol Slice 1**: deterministic 5×5 engine + bilingual cyber-neon UI (26/26 TDD) + live browser verified |
| **`v0.2.0` (Next)** | **Layered Long-Term Memory & Zero-Amnesia Handoff** | Reusable `memory-kit` skill (4-layer memory templates + init & anti-bloat audit scripts) | Cross-session / cross-device continuation into **Slice 2** tactical engine |
| **`v0.3.0`** | **Multi-Tenant Overlay, Permission Boundaries & Deterministic Hooks** | Cross-platform `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`) + runnable `examples/enterprise-overlay/` org policy sample + least-privilege subagents | **Slice 2 Complete**: enemy intents, push/wall/pit/friendly-fire chains, Undo + live `Stop` Hook catch |
| **`v1.0.0`** | **Closed-Loop Verification, Multi-Agent Orchestration & 3-Tier Evals** | Specialist subagent team + dual-channel browser verification + full `structural` / `routing` / `behavioral` evals | **Slices 3–4**: 5-wave roguelike upgrades, neon polish, public playable demo |

---

## License

Released under the [MIT License](./LICENSE).
