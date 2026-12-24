# BlueJ Agentic Engineering Harness

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

> **From Vibe Coding to Industrial-Grade Agent Loops** — an open-source, cross-platform (**macOS & Windows**) **Harness Engineering** system built natively for **Google Antigravity**, forged in public through real software delivery.
>
> **从 Vibe Coding 到工业级 Agent 工程闭环** —— 原生面向 **Google Antigravity**、跨平台（macOS & Windows）的开源 **Harness Engineering** 体系，通过真实软件交付实战淬炼而成。👉 [阅读完整中文文档](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Release: v1.0.0](https://img.shields.io/badge/Release-v1.0.0-22d3ee.svg)](#4-release-roadmap-season-1-complete)
[![Play Neon Protocol](https://img.shields.io/badge/Live%20Demo-Neon%20Protocol-f43f5e.svg)](https://fuseintellect.com/neonprotocol/)
[![Platform: FuseIntellect](https://img.shields.io/badge/Platform-FuseIntellect-0ea5e9.svg)](https://fuseintellect.com/)
[![中文文档](https://img.shields.io/badge/文档-简体中文-38bdf8.svg)](./README.zh-CN.md)

> 🎮 **Play the Flagship Proving Ground Live**: [**Neon Protocol (5×5 Cyber-Neon Tactical Roguelike)**](https://fuseintellect.com/neonprotocol/) — pure static build, zero sign-up, instant `中文/EN` toggle ([seeded run `?seed=42`](https://fuseintellect.com/neonprotocol/?seed=42)).

---

## Why Harness Engineering?

Modern coding agents rarely fail because the underlying LLM is too weak — they fail because the **harness** around the model is missing.

BlueJ `v1.0.0` turns principles from leading AI engineering research into **zero-dependency, copy-and-run code** you can drop into any real repository today:

| Engineering Pillar | Research Inspiration | What BlueJ `v1.0.0` Ships (Ready Now) |
| :--- | :--- | :--- |
| **1. Context Budgeting & Dynamic Routing** | **Anthropic** (*Effective Context Engineering*) & **OpenAI** (*Harness Engineering*) — fight *Context Rot* with minimal always-on rules and progressive disclosure | Lean `plugins/bluej/rules/AGENTS.md` (**1.3 KB / 8 KB cap**) + `bluej-router` orchestrating **Spec → Slice → TDD → Verify** (`spec-forge`, `slice-planner`, `tdd-builder`, `browser-verify`) |
| **2. Layered Long-Term Memory** | **Anthropic** (*Effective Harnesses for Long-Running Agents*) — zero-amnesia continuity across fresh sessions & OS switches | Standalone `memory-kit` skill with 4-layer templates (`STATE` / `PRINCIPLES` / `DECISIONS` / `LOG`) + cross-platform `init-memory.mjs` & anti-bloat `check-memory.mjs` |
| **3. Multi-Tenant Isolation & Deterministic Hooks** | **OpenAI / Enterprise Governance** — soft prompts alone cannot hold security boundaries | Cross-platform Polyglot `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`, Windows `cmd /c` + macOS/Linux `nvm`/`fnm`/`volta`/`asdf`/`mise`/Homebrew) + zero-fork 3-layer [`examples/enterprise-overlay/`](./examples/enterprise-overlay/README.md) |
| **4. Multi-Agent Orchestration, Dual-Channel Verification & 3-Tier Evals** | **Anthropic** (*Evaluator–Optimizer*) & **Addy Osmani** ([`addyosmani/agent-skills`](https://github.com/addyosmani/agent-skills), MIT) — least-privilege reviewers & workflow evals | 4 specialist subagents (`bluej-readonly-auditor`, `bluej-diff-reviewer`, `bluej-playtester`, `bluej-scoped-implementer`) + dual-channel Fail-Closed `browser-verify` (built-in Browser → Chrome DevTools MCP → zero-dep Node CDP `cdp-smoke.mjs`) + **3-Tier Eval Suite** (`structural` / `routing` / `behavioral`) |

> **Attribution & Open-Source Ethos**: BlueJ gratefully draws inspiration from Addy Osmani's MIT-licensed `addyosmani/agent-skills` and the public engineering blogs of Google, OpenAI, and Anthropic (full mapping in [`docs/REFERENCES.md`](./docs/REFERENCES.md)). BlueJ is **not** a reskin or translation — it is built from first principles around Antigravity's native primitives and released under MIT with **zero crippled features**.

---

## 60-Second Quick Start: Clone & Install BlueJ `v1.0.0`

Zero third-party runtime dependencies (Node.js v20+ LTS only), cross-platform across macOS and Windows:

### 1. Clone this repository
```bash
git clone https://github.com/bluej-agents/bluej-harness.git
cd bluej-harness
```
*(Want to test everything immediately before copying? This repo already dogfoods `plugins/bluej/` out of the box — run `node evals/run-all.mjs` right now!)*

### 2. Copy the standalone plugin into your own repo
```text
your-project/
├── .agents/            # hidden dot-folder (press Cmd+Shift+. in macOS Finder)
│   └── plugins.json
└── plugins/
    └── bluej/          # copy directly from this repo's plugins/bluej/
```

### 3. Register it with a workspace-relative path (`.agents/plugins.json`)
```json
{
  "entries": [
    { "path": "plugins" }
  ]
}
```

### 4. Open your project in Antigravity and start a fresh session
Antigravity automatically discovers `plugins/bluej/`, activates the cross-platform `SessionStart` / `PreToolUse` / `Stop` hooks, loads the **1.3 KB** charter, mounts all **4 least-privilege specialist subagents**, and registers all **6 progressive skills**:

```text
User Request ──▶ bluej-router ──▶ spec-forge ──▶ slice-planner ──▶ tdd-builder ──▶ browser-verify
                                  (Lock Spec)    (Thin Slices)     (RED-GREEN)     (Dual-Channel E2E)
                                        │                               │                 │
                                        ▼                               ▼                 ▼
                                   memory-kit                 bluej-diff-reviewer   bluej-playtester
                               (4-Layer Zero-Amnesia)         bluej-readonly-auditor (No Write Rights)
```

Try prompting Antigravity:
> *"Use `bluej-router` to plan and build `<your feature>` — run `spec-forge` and `slice-planner` before writing code, verify with `tdd-builder` and `browser-verify`, and have `bluej-diff-reviewer` review the diff."*

Bootstrap 4-layer project memory in 10 seconds:
```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```

See [`plugins/bluej/README.md`](./plugins/bluej/README.md) for the complete plugin manifest, subagent tool allowlists, and Windows/macOS hook runtime notes.

> **Using Claude Code, Cursor, or Codex?**  
> While `.agents/plugins.json` hot-loading and Antigravity `hooks.json` payloads are native to Antigravity, the core architecture (`1.3 KB AGENTS.md` routing map + progressive `SKILL.md` templates + pure Node.js policy evaluators in `hooks/lib/` + 3-Tier `evals/`) is plain Markdown & zero-dependency Node.js — place the routing map in `CLAUDE.md` (with skills in `.claude/skills/`) for Claude Code, or in `.cursor/rules/` for Cursor, and wire `hooks/lib/*.mjs` into your host's hook schema.

---

## Live Proving Ground: `Neon Protocol` (`v1.0.0`)

Every skill, hook, subagent boundary, and eval in BlueJ was battle-tested by shipping a real, playable 5×5 cyber-neon tactical roguelike in [`examples/web-game/`](./examples/web-game/README.md):

- **Play Online Now**: [**https://fuseintellect.com/neonprotocol/**](https://fuseintellect.com/neonprotocol/) (or reproducible seed [`?seed=42`](https://fuseintellect.com/neonprotocol/?seed=42))
- **Highlights**: 5 escalating waves (Drone / Sniper / Brute + Wave 5 Boss with `Pit Guard`), locked enemy intents with SVG targeting lasers, push/wall/pit/unit-slam & friendly-fire bait combos, pre-attack Move Undo stack, between-wave 3-choose-1 roguelike upgrades from a 6-card pool (`Phase Swap`, `Arc Chain`, `Kinetic Overdrive`, etc.), zero-asset Web Audio synthesizer, S/A/B/C tactical scoring, bilingual `中文/EN` toggle, and desktop + mobile responsive layout.

### 1. Run the 3-Tier Harness Eval Suite (Node.js v20+ LTS)
```bash
# Run all 3 eval tiers (Structural + Routing + Behavioral)
node evals/run-all.mjs

# Run all 29 deterministic Node.js tests across hooks, overlay, memory-kit, CDP, routing & behavioral (macOS / Linux / Windows)
node --test evals/structural/memory-kit.test.mjs evals/structural/hooks-and-overlay.test.mjs evals/structural/browser-verify.test.mjs evals/routing/routing.test.mjs evals/behavioral/behavioral.test.mjs
```
Expected scorecard:
- **Tier 1 Structural**: `0 failed (ALL GREEN)` (`17 passed` in public repo; `19 passed` when optional workspace `AGENTS.md` & `docs/STATUS.md` budgets are present)
- **Tier 2 Routing**: `96.2% Top-1 | 100.0% canonical | 0 false triggers`
- **Tier 3 Behavioral**: `9/9 pass precision | 9/9 fail recall` (verified against real `PreToolUse` & `Stop` hook engines + live `--transcript` auditing)

### 2. Run `Neon Protocol` Tests & Local Dev Server
```bash
cd examples/web-game
npm install
npm test          # 67/67 Vitest tests (12 suites: pure engine + UI/i18n/SVG/Audio)
npm run typecheck # tsc --noEmit (0 errors)
npm run build     # Pure static bundle in dist/ (~27 KB gzipped)
npm run dev       # Open http://localhost:5173/?seed=42
```

---

## Enterprise Overlay & Team Customization (Open Core × Enterprise Overlay)

BlueJ's open-source core (`plugins/bluej/`) is **100% complete under MIT** and designed from day one so engineering organizations can layer private policies on top **without forking upstream BlueJ**:

```text
Layer 1: Upstream BlueJ Core (plugins/bluej/ — MIT)
   └── SDLC skills, memory-kit, anti-rationalization, cross-platform hooks, 4 specialist subagents
         ▲ inherited via workspace-relative .agents/plugins.json (zero fork)
Layer 2: Enterprise Overlay Plugin (see examples/enterprise-overlay/)
   └── Org coding/security charter + non-overridable PreToolUse policy hooks + internal MCP servers
         ▲
Layer 3: Tenant / Service Workspace (.agents/plugins.json)
   └── Inherits Layer 1 + Layer 2 with strict cross-tenant isolation & security-tier enforcement
```

Explore the runnable multi-tenant sample in [`examples/enterprise-overlay/README.md`](./examples/enterprise-overlay/README.md) (`payments-service` high-security tier vs `marketing-site` standard tier).

### Need a Custom Enterprise Harness for Your Engineering Team?
If your organization wants to roll out production-grade Agentic / Harness Engineering tailored to your repositories and compliance bar, I offer **Enterprise Overlay customization & team enablement**:
- **Private Security & Compliance Hooks**: deterministic `PreToolUse` / `Stop` gates for secrets, cross-repo boundaries, production change approvals, and audit logging.
- **Organization Rule & Skill Overlays**: zero-fork Layer-2 plugins encoding your internal architecture conventions, review rubrics, and language stacks.
- **Internal Toolchain MCP Integration**: connecting Antigravity safely to CI/CD, Jira/Linear, internal docs, and IM approval workflows.
- **Team Enablement & Architecture Advisory**: migrating teams from ad-hoc vibe coding to measurable 3-Tier Eval engineering loops.

- **Business Inquiries**: [bluej@fuseintellect.com](mailto:bluej@fuseintellect.com)
- **Platform & Live Agents**: [https://fuseintellect.com/](https://fuseintellect.com/) (*FuseIntellect — AI tools crafted by bluej*)

---

## Repository Layout

```text
bluej-harness/
├── .agents/
│   └── plugins.json               # Workspace-relative dogfood registration for plugins/bluej
├── plugins/bluej/                 # 100% standalone, reusable MIT Antigravity Plugin (v1.0.0)
│   ├── plugin.json                # Official plugin manifest
│   ├── rules/AGENTS.md            # Always-on charter & skill routing index (<= 8 KB)
│   ├── skills/                    # 6 progressive skills (router/spec/slice/tdd/browser-verify/memory-kit)
│   ├── agents/                    # 4 least-privilege specialist subagents (auditor/reviewer/playtester/implementer)
│   ├── hooks.json & hooks/        # Cross-platform Polyglot deterministic lifecycle hooks
│   └── references/                # On-demand anti-rationalization & evidence standard
├── evals/                         # Zero-dependency 3-Tier Harness Eval suite
│   ├── run-all.mjs                # Unified scorecard runner
│   ├── structural/                # Tier 1: manifest, budgets, hooks, subagents, overlay, isolation
│   ├── routing/                   # Tier 2: live frontmatter routing accuracy & collision checks
│   └── behavioral/                # Tier 3: anti-rationalization scenarios, real hooks & transcript audit
├── examples/
│   ├── web-game/                  # Proving ground: Neon Protocol v1.0.0 (TypeScript + Vite + Vitest)
│   └── enterprise-overlay/        # Runnable 3-layer multi-tenant Enterprise Overlay sample
└── docs/                          # Public reference architecture & Big-Tech engineering mapping
    ├── REFERENCES.md              # Google / OpenAI / Anthropic blog-to-module map
    └── VISION_AND_SPEC.md         # Product vision, Addy comparison & Neon Protocol spec
```

---

## 4-Release Roadmap (Season 1 Complete)

Every Season 1 milestone shipped **immediately runnable open-source harness capabilities** verified end-to-end on `Neon Protocol`:

| Release | Harness Engineering Focus | Shipped Open-Source Capabilities | Proving Ground Milestone |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | **Context Budgeting, Dynamic Skill Routing & Agent Loop** | `plugins/bluej/` core 5 skills + anti-rationalization guard + `evals/structural/run.mjs` | **Slice 1**: deterministic 5×5 engine + bilingual cyber-neon UI (26/26 TDD) + live browser verified |
| **`v0.2.0`** | **Layered Long-Term Memory & Zero-Amnesia Handoff** | Reusable `memory-kit` skill (4-layer memory templates + `init-memory.mjs` & `check-memory.mjs`) | **Slice 2-A**: pit terrain, enemy intents, 4-branch `Pulse Push` collision engine (35/35 TDD) |
| **`v0.3.0`** | **Multi-Tenant Overlay, Permission Boundaries & Deterministic Hooks** | Cross-platform Polyglot `hooks.json` (`SessionStart` / `PreToolUse` / `Stop`) + `examples/enterprise-overlay/` + least-privilege subagents | **Slice 2-B**: locked-intent friendly-fire bait, Move Undo stack, SVG targeting lasers (47/47 TDD) |
| **`v1.0.0` (Latest)** | **Closed-Loop Verification, Multi-Agent Orchestration & 3-Tier Evals** | 4-role specialist subagent team + dual-channel Fail-Closed `browser-verify` (`cdp-smoke.mjs`) + complete `structural` / `routing` / `behavioral` 3-Tier Evals | **Slices 3–4**: 5-wave roguelike, Boss `Pit Guard`, 3-choose-1 upgrades (6-card pool), Web Audio synth, 67/67 TDD & [live demo](https://fuseintellect.com/neonprotocol/) |

---

## License & Notice

Released under the [MIT License](./LICENSE).

> *Note: `Neon Protocol` in `examples/web-game/` is an open-source engineering teaching demo built solely for BlueJ and has no affiliation with any similarly named commercial games on Steam or other platforms.*
