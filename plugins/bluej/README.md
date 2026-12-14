# BlueJ Antigravity Plugin (`plugins/bluej/`)

This directory is the **standalone, reusable open-source Antigravity Plugin** for the BlueJ Agentic Engineering Workflow.

## Design Boundaries
- 100% general-purpose — contains **no** repository-private notes, video production metadata, or demo-specific business rules.
- Designed to be loaded directly via `.agents/plugins.json` (workspace-relative) or installed as a standalone Antigravity plugin, and cleanly extended by enterprise overlay plugins without forking.

## Current Contents (v0.2.0)
- `plugin.json` — Official Antigravity plugin manifest
- `rules/AGENTS.md` — Lean always-on engineering charter & skill routing cues (strictly <= 8 KB)
- `skills/` — Progressive-disclosure lifecycle skills:
  - `bluej-router` — Lifecycle phase router and workflow gatekeeper
  - `spec-forge` — Lean, testable specification authoring before code
  - `slice-planner` — Vertical-slice decomposition with file ownership and test matrices
  - `tdd-builder` — Strict Red-Green-Refactor execution and verification reporting
  - `browser-verify` — Antigravity built-in Browser subagent functional, console, and visual acceptance
  - `memory-kit` — Generic 4-layer long-term memory templates, cross-platform initializer (`init-memory.mjs`), and anti-bloat hygiene auditor (`check-memory.mjs`)
- `references/anti-rationalization.md` — Shared excuse-blocking table, red-flag self-interruption checklist, and verification evidence standard

## Planned Additions (v0.3+)
- `v0.3`: `hooks.json` & `hooks/*.mjs` — Cross-platform Node.js deterministic lifecycle gates (`SessionStart`, `PreToolUse`, `Stop`) plus organization-level overlay boundary patterns
- `v1.0`: `agents/` — Specialist least-privilege subagents (`reviewer.md`, `playtester.md`, `auditor.md`) and dual-channel browser verification
