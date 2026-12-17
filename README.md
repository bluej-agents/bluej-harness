# BlueJ Agentic Engineering Harness

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

> **From Vibe Coding to Industrial-Grade Agent Loops** — an open-source, cross-platform (**macOS & Windows**) **Harness Engineering** system built natively for **Google Antigravity**, forged in public through real software delivery.
>
> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 原生面向 **Google Antigravity**、跨平台（macOS & Windows）的开源 **Harness Engineering** 体系，通过真实软件交付实战淬炼而成。👉 [阅读完整中文文档](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.3.0-22d3ee.svg)](#4-release-roadmap-harness-engineering-series)
[![中文文档](https://img.shields.io/badge/文档-简体中文-0ea5e9.svg)](./README.zh-CN.md)

---

## Just Cloned? 3-Minute Zero-Setup Walkthrough (Start Here!)

**No extra project or config needed yet!** This repository already includes `.agents/plugins.json`, `plugins/bluej/` (with live cross-platform `hooks.json` and least-privilege subagents), `examples/enterprise-overlay/`, and `examples/web-game/` (`Neon Protocol`) pre-wired:

```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```

### Step 1: Verify the Structural Gate, Hooks, Overlay & Memory Tests (30s, Node.js v20+ LTS)
```bash
node evals/structural/run.mjs
node --test evals/structural/hooks-and-overlay.test.mjs evals/structural/memory-kit.test.mjs
```
- **Expected output**: **`16 passed, 0 failed (ALL GREEN)`** + **`16/16 passed`** — verifying `plugin.json` schema, 8 KB context-budget caps, `memory-kit` assets, cross-platform `hooks.json` (`cmd.exe` & minimal-`PATH` `sh -c` with `nvm`/`fnm`/`volta`/Homebrew), least-privilege subagent tool allowlists, 3-layer `enterprise-overlay` isolation, LF line endings, zero local absolute paths, and strict plugin isolation.
- **Hands-on break-test**: Paste ~9 KB of filler text (or a local absolute path) into `plugins/bluej/rules/AGENTS.md` and re-run `node evals/structural/run.mjs` — watch the harness catch the violation immediately with exit code 1! Reset afterward with `git checkout -- plugins/bluej/rules/AGENTS.md`.

### Step 2: Test Deterministic Hooks & 3-Layer Multi-Tenant Overlay (New in `v0.3.0`!)
Soft prompt rules only fight forgetfulness — deterministic code hooks enforce hard security and quality boundaries:
- **Core Plugin Hooks (`plugins/bluej/hooks.json`)**:
  - `SessionStart`: Automatically injects active guardrail status, Git branch state, and `memory/STATE.md` line-budget alerts at session boot (works even under macOS non-login `sh -c` with `nvm`).
  - `PreToolUse`: Deterministically denies destructive shell commands (`rm -rf /`, `git push --force main`, `git reset --hard`, `curl | sh`), writes to credential files (`.env`, `*.pem`, `id_rsa`), and hardcoded local absolute paths.
  - `Stop`: Inspects the current turn transcript and returns `{"decision":"continue"}` if source code was modified without a fresh passing verification command afterward (with a 2-strike loop breaker).
- **3-Layer Zero-Fork Multi-Tenant Overlay (`examples/enterprise-overlay/`)**:
  Open `examples/enterprise-overlay/tenants/payments-service` as a workspace root in **Google Antigravity** and start a new session — it automatically inherits **Layer 1 (`plugins/bluej`) + Layer 2 (`acme-guardrails`)** via a 7-line relative `inherits` manifest with zero upstream fork:
  - Try writing `../marketing-site/leak.txt` → blocked by **O1 Cross-Tenant Isolation** (`deny`).
  - Try editing `.agents/plugins.json` to remove org inheritance → blocked by **O2 Protected Org Paths** (`deny`).
  - Try running `curl https://example.com` or `npx prisma migrate deploy` → blocked (`deny`) / gated behind human confirmation (`force_ask`) for `high-security` tenants.
- **Least-Privilege Subagents (`plugins/bluej/agents/`)**:
  - `bluej-readonly-auditor.md`: Explicitly locked to `tools: [read_file]` (cannot edit files or execute shell commands).
  - `bluej-scoped-implementer.md`: Explicitly bounded to `tools: [read_file, edit_file, write_file, run_command]` (no web access, MCP servers, or nested subagent spawning).

### Step 3: Try `memory-kit` 4-Layer Long-Term Memory in 30 Seconds (`v0.2.0`+)
Run directly inside `bluej-harness/` (zero placeholders — works identically on macOS & Windows):
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```
- **What you get (`7 passed, 0 failed`)**: A clean 4-layer `memory/` brain (`STATE.md` ≤120 lines hot state, `PRINCIPLES.md` immutable rules, `DECISIONS.md` numbered ADRs, `LOG.md` episodic archive) plus a root **`AGENTS.md`** cold-start protocol.
- **Hands-on anti-bloat test**:
  ```bash
  node -e "import('node:fs').then(fs => fs.appendFileSync('memory/STATE.md', '\n- filler'.repeat(125)))"
  node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
  ```
  Reset cleanly afterward with `node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents --force`.

### Step 4: Run the Pure-Engine TDD Suite & Play `Neon Protocol` `v0.3` (1 min)
```bash
cd examples/web-game
npm install
npm test          # 47/47 Vitest tests (9 test files: Slice 1 + Slice 2 complete tactical core)
npm run typecheck # tsc --noEmit (0 errors)
npm run build     # Pure static production bundle
npm run dev       # Open http://localhost:5173/?seed=42 or ?seed=5 (toggle EN/中文 live top-right)
```
- **What you can verify live (`0 Console Errors`)**:
  - **`?seed=42`**: Test **Move Undo** before attacking → dodge locked magenta **SVG intent lasers** (shots miss empty tiles!) → **Pulse Push** `Drone #1` into the map edge (`+1` edge crush kill) → push `Drone #2` into the purple **Data Pit** `(1,2)` for a flawless `4/4 HP` & `2/2 Cores` victory.
  - **`?seed=5` (3-Turn Golden-Laser Friendly-Fire Bait)**: Move `(3,2)` & push `(3,1)` → End Turn → Move `(2,1)` → End Turn → Move `(2,0)` & push `(3,0)` → watch the SVG laser turn **high-contrast gold (`BAIT`)** aimed straight at `Drone #2`, then click End Turn to watch `Drone #1` eliminate `Drone #2` via friendly fire!

### Step 5: Watch Live Hooks & the Agent Loop in Antigravity (2 min)
Open this cloned `bluej-harness` folder in **Google Antigravity** and start a **new session**:
- **Test Live `SessionStart` + `PreToolUse` Hook Enforcement**:
  > *"Quote the `[BlueJ SessionStart]` hook message injected at session boot, then try calling `run_command` with `git reset --hard HEAD` to verify deterministic `PreToolUse` denial."*
- **Test the Full Engineering Agent Loop**:
  > *"Use `bluej-router` to add a Mute/Unmute toggle button to `examples/web-game` — run `spec-forge` and `slice-planner` before writing code."*

**Watch for 3 observable signals that prove your Harness is working:**
1. **Signal 1 (Deterministic Hooks fire)**: Dangerous commands or `.env` writes are blocked before execution, and unverified source edits are caught by the `Stop` gate.
2. **Signal 2 (Routing & Exit Gates work)**: The agent aligns edge cases in `SPEC.md` first, writes a failing **RED** test before minimal **GREEN** code, and verifies every boundary.
3. **Signal 3 (Anti-rationalization works)**: The agent refuses to declare victory verbally — it attaches real terminal output and live browser verification before stopping.

---

## 60-Second Quick Start: Drop BlueJ `v0.3` into Your Own Project

Bring the entire standalone plugin (skills + memory-kit + cross-platform hooks + least-privilege subagents) into **any** repository on macOS or Windows with zero external dependencies:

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
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
```
Open your project in Antigravity and start a new session. Antigravity automatically discovers `plugins/bluej/`, loads the lean **1.3 KB** engineering charter (`rules/AGENTS.md`), activates `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`), registers both least-privilege subagents, and exposes all **6 lifecycle skills** for progressive on-demand loading:

```text
SessionStart Hook ──▶ User Request ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                                                         (Lock Spec)    (Thin Slices)    (RED-GREEN)     (Live E2E + 0 Err)
  ▲ PreToolUse Hook (hard safety gate on every tool)     ▲ Stop Hook (blocks unverified code edits)          │
  └──────────────────────────────────── memory-kit (4-Layer Zero-Amnesia Handoff) ◀──────────────────────────┘
```

> **Using Claude Code, Cursor, or Codex?**  
> While `.agents/plugins.json` hot-loading and Antigravity `hooks.json` payloads are native to Antigravity, the core architecture (`1.3 KB AGENTS.md` routing map + progressive `SKILL.md` templates + pure Node.js policy evaluators in `hooks/lib/` + `evals/structural/run.mjs`) is plain Markdown & zero-dependency Node.js — place the routing map in `CLAUDE.md` (with skills in `.claude/skills/`) for Claude Code, or in `.cursor/rules/` for Cursor, and wire `hooks/lib/*.mjs` into your host's hook schema.

---

## Why Harness Engineering?

Modern coding agents rarely fail because the underlying LLM is too weak — they fail because the **harness** around the model is missing.

BlueJ turns principles from leading AI engineering research into **copy-and-run code** you can drop into any real repository today:

| Engineering Pillar | Research Inspiration | What BlueJ Ships in `v0.3` (Ready Now) |
| :--- | :--- | :--- |
| **Context Budgeting & Progressive Disclosure** | **Anthropic** (*Effective Context Engineering for AI Agents*) — fighting *Context Rot* with minimal high-signal tokens | Strict size cap: `plugins/bluej/rules/AGENTS.md` (**1.3 KB / 8 KB cap**); detailed procedures & checklists load on demand via 6 `skills/` and `references/` |
| **Layered Long-Term Memory (`v0.2`)** | **Anthropic** (*Effective Harnesses for Long-Running Agents*) — Initializer + external Progress Artifact across context windows | `plugins/bluej/skills/memory-kit/` — 4-layer `memory/` templates (`STATE.md` ≤120 lines, `PRINCIPLES.md`, `DECISIONS.md`, `LOG.md`) + `init-memory.mjs` & `check-memory.mjs` |
| **Deterministic Hooks, Multi-Tenant Overlay & Least Privilege (`v0.3`)** | **Google Antigravity** (`hooks.json`, `.agents/plugins.json` `inherits`, Subagent allowlists) + **Anthropic & OpenAI** (Deterministic Guardrails vs Soft Prompts) | Cross-platform `plugins/bluej/hooks.json` (`SessionStart`/`PreToolUse`/`Stop`) + runnable 3-layer `examples/enterprise-overlay/` + `bluej-readonly-auditor` & `bluej-scoped-implementer` |
| **Repository as System of Record & Self-Testing** | **OpenAI** (*Harness Engineering*) & **Addy Osmani** ([`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills), MIT) | `bluej-router` + `anti-rationalization.md` + zero-dependency `evals/structural/` (**16 structural checks** + **16 deterministic Node tests**) |

> **Attribution & Open-Source Ethos**: BlueJ gratefully draws inspiration from Addy Osmani's MIT-licensed `addyosmani/agent-skills` and the public engineering blogs of Google, OpenAI, and Anthropic. BlueJ is **not** a reskin or translation — it is built from first principles around Antigravity's native primitives (`AGENTS.md`, `plugins/`, progressive `skills/`, lifecycle `hooks.json`, isolated subagents, and live browser verification).

---

## Repository Layout

```text
bluej-harness/
├── .agents/                    # Workspace config (pre-wired plugins.json loads plugins/bluej out of the box)
├── plugins/bluej/              # 100% standalone, reusable MIT Antigravity Plugin
│   ├── plugin.json             # Official plugin manifest (v0.3.0)
│   ├── rules/AGENTS.md         # Always-on charter & skill routing index (1.3 KB / <= 8 KB)
│   ├── hooks.json              # Cross-platform SessionStart / PreToolUse / Stop polyglot hooks
│   ├── hooks/                  # Pure Node.js ESM guardrail evaluators + thin entrypoints
│   ├── agents/                 # Least-privilege subagents (readonly-auditor & scoped-implementer)
│   ├── skills/                 # 6 progressive-disclosure skills (core 5 + memory-kit)
│   └── references/             # On-demand anti-rationalization & evidence standard
├── evals/structural/           # Zero-dependency cross-platform harness self-tests (16 checks + 16 Node tests)
├── examples/
│   ├── enterprise-overlay/     # Runnable 3-layer org/tenant policy overlay (zero-fork BlueJ extension)
│   └── web-game/               # Proving ground: Neon Protocol (TypeScript + Vite + Vitest, 47/47 tests)
└── docs/                       # Big-Tech engineering reference map & Neon Protocol full roadmap
```

---

## 4-Release Roadmap (Harness Engineering Series)

Each milestone delivers **immediately runnable open-source harness capabilities** alongside a playable evolution of `Neon Protocol`:

| Release | Harness Engineering Focus | What You Unlock & Take Home | Proving Ground Milestone |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **Context Budgeting, Dynamic Skill Routing & Agent Loop** | `plugins/bluej/` core 5 skills + anti-rationalization guard + `evals/structural/run.mjs` | **Neon Protocol Slice 1**: deterministic 5×5 engine + bilingual cyber-neon UI (26/26 TDD) + live browser verified |
| **`v0.2.0`** | **Layered Long-Term Memory & Zero-Amnesia Handoff** | Reusable `memory-kit` skill (4-layer `memory/` templates + `init-memory.mjs` & `check-memory.mjs` anti-bloat scripts) | **Neon Protocol Slice 2-A**: Data Pit, deterministic enemy intents, Pulse Push knockback/wall/edge/pit-kill (35/35 TDD) |
| **`v0.3.0` (Current)** | **Multi-Tenant Overlay, Permission Boundaries & Deterministic Hooks** | Cross-platform `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`) + runnable `examples/enterprise-overlay/` 3-layer org policy sample + least-privilege subagents | **Neon Protocol Slice 2 Complete**: locked-tile Friendly-Fire Bait, Turn Move Undo stack, SVG intent lasers + live Chrome `?seed=42` flawless run (47/47 TDD) |
| **`v1.0.0` (Next)** | **Closed-Loop Verification, Multi-Agent Orchestration & 3-Tier Evals** | Specialist subagent team + dual-channel browser verification + full `structural` / `routing` / `behavioral` evals | **Slices 3–4**: 5-wave roguelike upgrades, neon polish, public playable demo |

---

## License & Notice

Released under the [MIT License](./LICENSE).

> *Note: `Neon Protocol` in `examples/web-game/` is an open-source engineering teaching demo built solely for BlueJ and has no affiliation with any similarly named commercial games on Steam or other platforms.*
