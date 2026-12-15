# BlueJ Agentic Engineering Harness

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

> **From Vibe Coding to Industrial-Grade Agent Loops** — an open-source, cross-platform (**macOS & Windows**) **Harness Engineering** system built natively for **Google Antigravity**, forged in public through real software delivery.
>
> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 原生面向 **Google Antigravity**、跨平台（macOS & Windows）的开源 **Harness Engineering** 体系，通过真实软件交付实战淬炼而成。👉 [阅读完整中文文档](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.2.0-22d3ee.svg)](#4-release-roadmap-harness-engineering-series)
[![中文文档](https://img.shields.io/badge/文档-简体中文-0ea5e9.svg)](./README.zh-CN.md)

---

## Just Cloned? 3-Minute Zero-Setup Walkthrough (Start Here!)

**No extra project or config needed yet!** This repository already includes `.agents/plugins.json` and `plugins/bluej/` pre-wired, so you can test the full Agent Loop and playable proving ground (`Neon Protocol`) right inside this folder:

```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```

### Step 1: Verify the Structural Gate & Memory-Kit Tests — Then Break Them (30s, Node.js v20+ LTS)
```bash
node evals/structural/run.mjs
node --test evals/structural/memory-kit.test.mjs
```
- **Expected output**: **`13 passed, 0 failed (ALL GREEN)`** + **`6/6 passed`** — verifying plugin manifest schema, 8 KB context-budget caps, `memory-kit` assets, YAML frontmatter, markdown links, LF line endings, zero local absolute paths, and strict plugin isolation.
- **Hands-on break-test**: Paste ~9 KB of filler text (or a local absolute path) into `plugins/bluej/rules/AGENTS.md` and re-run `node evals/structural/run.mjs` — watch the harness catch the violation immediately with exit code 1! Reset afterward with `git checkout -- plugins/bluej/rules/AGENTS.md`.

### Step 2: Try `memory-kit` 4-Layer Long-Term Memory in 30 Seconds (New in `v0.2.0`!)
Run directly inside `bluej-harness/` (zero placeholders — works identically on macOS & Windows):
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```
- **What you get (`7 passed, 0 failed`)**: A clean 4-layer `memory/` brain (`STATE.md` ≤120 lines hot state, `PRINCIPLES.md` immutable rules, `DECISIONS.md` numbered ADRs, `LOG.md` episodic archive) plus a root **`AGENTS.md`** cold-start protocol (generated from `templates/AGENTS-coldstart.md`).
- **Hands-on anti-bloat test**: Push `memory/STATE.md` over 120 lines and watch the deterministic gate catch memory rot immediately (macOS & Windows):
  ```bash
  node -e "import('node:fs').then(fs => fs.appendFileSync('memory/STATE.md', '\n- filler'.repeat(125)))"
  node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
  ```
  Reset cleanly afterward with `node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents --force`.

### Step 3: Run the Pure-Engine TDD Suite & Play `Neon Protocol` `v0.2` (1 min)
```bash
cd examples/web-game
npm install
npm test          # 35/35 Vitest tests (Slice 1 + Slice 2-A Data Pit, Enemy Intents & Pulse Push)
npm run typecheck # tsc --noEmit (0 errors)
npm run build     # Pure static production bundle
npm run dev       # Open http://localhost:5173/?seed=42 (click EN/中文 top-right to toggle live)
```
- **What you can verify**: Refresh `?seed=42` ten times — board layout (including the purple **Data Pit**) and initial state are **100% deterministic**. Push an enemy into the map edge (`+1` collision DMG) or into the Data Pit (instant kill!), and break any boundary check in `src/engine/` to watch Vitest catch it in milliseconds.

### Step 4: Watch Zero-Amnesia Cold Start & the Live Agent Loop (2 min)
Open this cloned `bluej-harness` folder in **Google Antigravity** and start a **new session**:
- **Try EP02 Zero-Amnesia Cold Start** (after Step 2 above):
  > *"Follow `AGENTS.md` cold-start protocol: read our 3 memory files and summarize current milestone, principles, and next step."*
  Watch the agent automatically read `memory/STATE.md` → `memory/PRINCIPLES.md` → `memory/DECISIONS.md` and recover full project context in seconds!
- **Try the Full Engineering Agent Loop**:
  > *"Use `bluej-router` to add a Mute/Unmute toggle button to `examples/web-game` — run `spec-forge` and `slice-planner` before writing code."*

**Watch for 3 observable signals that prove your Agent Loop is working:**
1. **Signal 1 (Routing works)**: The agent pauses instead of blindly editing 5 files — it aligns edge cases with you and updates `SPEC.md` first.
2. **Signal 2 (Exit Gate works)**: In the terminal, you see a failing **RED** test first, followed by minimal code turning it **GREEN**.
3. **Signal 3 (Anti-rationalization works)**: The agent refuses to declare victory verbally — it attaches real terminal output and live browser verification before stopping.

---

## 60-Second Quick Start: Drop BlueJ `v0.2` into Your Own Project

Once you have seen the loop in action, bring it into **any** existing repository on macOS or Windows with zero external dependencies:

### 1. Copy the standalone plugin into your repo
```text
your-project/
├── .agents/            # hidden dot-folder (press Cmd+Shift+. in macOS Finder)
│   └── plugins.json    # create in Step 2 (5 lines below)
└── plugins/
    └── bluej/          # copy from this repo's plugins/bluej/
```

### 2. Create `.agents/plugins.json` with these exact 5 lines
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 3. Bootstrap 4-Layer Memory (Optional, 1 Command) & Open in Antigravity
From your project root, scaffold your project's 4-layer memory and cold-start `AGENTS.md`:
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
```
Then open your project in Antigravity and start a new session. Antigravity automatically discovers `plugins/bluej/`, loads the lean **1.3 KB** engineering charter (`rules/AGENTS.md`), and registers all **6 lifecycle skills** (including `memory-kit`) for progressive on-demand loading:

```text
User Request ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                                  (Lock Spec)    (Thin Slices)    (RED-GREEN-REFACTOR) (Live E2E + 0 Errors)
                                                                                          │
                                            memory-kit (4-Layer Zero-Amnesia Handoff) ◀───┘
```

> **Using Claude Code, Cursor, or Codex?**  
> While `.agents/plugins.json` hot-loading is native to Antigravity, the core 4-file pattern (`1.3 KB AGENTS.md` routing map + `SKILL.md` Trigger/Steps/Exit Gate/Anti-Rationalization template + `evals/structural/run.mjs`) is plain Markdown & zero-dependency Node.js — place the routing map in root `CLAUDE.md` (with skills in `.claude/skills/`) for Claude Code, or in `.cursor/rules/` for Cursor.

---

## Why Harness Engineering?

Modern coding agents rarely fail because the underlying LLM is too weak — they fail because the **harness** around the model is missing.

BlueJ turns principles from leading AI engineering research into **copy-and-run code** you can drop into any real repository today:

| Engineering Pillar | Research Inspiration | What BlueJ Ships in `v0.2` (Ready Now) |
| :--- | :--- | :--- |
| **Context Budgeting & Progressive Disclosure** | **Anthropic** (*Effective Context Engineering for AI Agents*) — fighting *Context Rot* by curating the smallest set of high-signal tokens | Strict size cap: `plugins/bluej/rules/AGENTS.md` (**1.3 KB / 8 KB cap**); detailed procedures & checklists load on demand via 6 `skills/` and `references/` |
| **Layered Long-Term Memory (New in `v0.2`)** | **Anthropic** (*Effective Harnesses for Long-Running Agents*) — Initializer + external Progress Artifact for zero-amnesia handoffs across context windows | `plugins/bluej/skills/memory-kit/` — 4-layer `memory/` templates (`STATE.md` ≤120 lines, `PRINCIPLES.md`, `DECISIONS.md`, `LOG.md`) + `init-memory.mjs` & `check-memory.mjs` |
| **Repository as System of Record & Dynamic Routing** | **OpenAI** (*Harness Engineering: Leveraging Codex in an Agent-First World*) — `AGENTS.md` as a map, treating agent failures as harness signals | Native `.agents/plugins.json` hot-loading + `bluej-router` enforcing **Spec → Slice → TDD → Verify** (`spec-forge`, `slice-planner`, `tdd-builder`, `browser-verify`) |
| **Anti-Rationalization & Structural Self-Testing** | **Addy Osmani** ([`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills), MIT) — excuse tables & workflow evals | `plugins/bluej/references/anti-rationalization.md` + zero-dependency `evals/structural/run.mjs` (**13 structural checks** + **6 `memory-kit` tests**) |

> **Attribution & Open-Source Ethos**: BlueJ gratefully draws inspiration from Addy Osmani's MIT-licensed `addyosmani/agent-skills` and the public engineering blogs of Google, OpenAI, and Anthropic. BlueJ is **not** a reskin or translation — it is built from first principles around Antigravity's native primitives (`AGENTS.md`, `plugins/`, progressive `skills/`, lifecycle `hooks.json`, isolated subagents, and live browser verification).

---

## Repository Layout

```text
bluej-harness/
├── .agents/                    # Workspace config (pre-wired plugins.json loads plugins/bluej out of the box)
├── plugins/bluej/              # 100% standalone, reusable MIT Antigravity Plugin
│   ├── plugin.json             # Official plugin manifest
│   ├── rules/AGENTS.md         # Always-on charter & skill routing index (1.3 KB / <= 8 KB)
│   ├── skills/                 # 6 progressive-disclosure skills (core 5 + memory-kit)
│   └── references/             # On-demand anti-rationalization & evidence standard
├── evals/structural/           # Zero-dependency cross-platform harness self-tests (13 checks + 6 memory-kit tests)
├── examples/web-game/          # Proving ground: Neon Protocol (TypeScript + Vite + Vitest)
└── docs/                       # Big-Tech engineering reference map & Neon Protocol full roadmap
```

---

## 4-Release Roadmap (Harness Engineering Series)

Each milestone delivers **immediately runnable open-source harness capabilities** alongside a playable evolution of `Neon Protocol`:

| Release | Harness Engineering Focus | What You Unlock & Take Home | Proving Ground Milestone |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **Context Budgeting, Dynamic Skill Routing & Agent Loop** | `plugins/bluej/` core 5 skills + anti-rationalization guard + `evals/structural/run.mjs` | **Neon Protocol Slice 1**: deterministic 5×5 engine + bilingual cyber-neon UI (26/26 TDD) + live browser verified |
| **`v0.2.0` (Current)** | **Layered Long-Term Memory & Zero-Amnesia Handoff** | Reusable `memory-kit` skill (4-layer `memory/` templates + `init-memory.mjs` & `check-memory.mjs` anti-bloat scripts) | **Neon Protocol Slice 2-A**: Data Pit, deterministic enemy intents, Pulse Push knockback/wall/edge/pit-kill (35/35 TDD) |
| **`v0.3.0` (Next)** | **Multi-Tenant Overlay, Permission Boundaries & Deterministic Hooks** | Cross-platform `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`) + runnable `examples/enterprise-overlay/` org policy sample + least-privilege subagents | **Slice 2 Complete**: locked-tile friendly-fire bait, Undo stack, SVG intent lasers + live `Stop` Hook catch |
| **`v1.0.0`** | **Closed-Loop Verification, Multi-Agent Orchestration & 3-Tier Evals** | Specialist subagent team + dual-channel browser verification + full `structural` / `routing` / `behavioral` evals | **Slices 3–4**: 5-wave roguelike upgrades, neon polish, public playable demo |

---

## License & Notice

Released under the [MIT License](./LICENSE).

> *Note: `Neon Protocol` in `examples/web-game/` is an open-source engineering teaching demo built solely for BlueJ and has no affiliation with any similarly named commercial games on Steam or other platforms.*
