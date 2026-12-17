# BlueJ Antigravity Plugin (`plugins/bluej/`)

This directory is the **standalone, reusable open-source Antigravity Plugin** for the BlueJ Agentic Engineering Workflow.

## Design Boundaries
- 100% general-purpose — contains **no** repository-private notes, video production metadata, or demo-specific business rules.
- Designed to be loaded directly via `.agents/plugins.json` (workspace-relative) or installed as a standalone Antigravity plugin, and cleanly extended by enterprise overlay plugins without forking.

## Current Contents (v0.3.0-alpha.1)
- `plugin.json` — Official Antigravity plugin manifest
- `rules/AGENTS.md` — Lean always-on engineering charter & skill routing cues (strictly <= 8 KB)
- `skills/` — Progressive-disclosure lifecycle skills:
  - `bluej-router` — Lifecycle phase router and workflow gatekeeper
  - `spec-forge` — Lean, testable specification authoring before code
  - `slice-planner` — Vertical-slice decomposition with file ownership and test matrices
  - `tdd-builder` — Strict Red-Green-Refactor execution and verification reporting
  - `browser-verify` — Antigravity built-in Browser subagent functional, console, and visual acceptance
  - `memory-kit` — Generic 4-layer long-term memory templates, cross-platform initializer (`init-memory.mjs`), and anti-bloat hygiene auditor (`check-memory.mjs`)
- `hooks.json` & `hooks/` — Cross-platform Node.js deterministic lifecycle gates (`SessionStart`, `PreToolUse`, `Stop`) compatible with Windows `cmd /c` and macOS/Linux non-login `sh -c` (`nvm`, `fnm`, `volta`, `asdf`, `mise`, Homebrew)
- `agents/` — Least-privilege subagents with explicit tool allowlists:
  - `bluej-readonly-auditor.md` — Strictly read-only auditor (`tools: [read_file]`)
  - `bluej-scoped-implementer.md` — Sandboxed vertical-slice implementer (`tools: [read_file, edit_file, write_file, run_command]`)
- `references/anti-rationalization.md` — Shared excuse-blocking table, red-flag self-interruption checklist, and verification evidence standard

## Cross-Platform Runtime Troubleshooting
- **macOS / Linux (`nvm` / `fnm` / `volta` / Homebrew)**: `hooks.json` automatically retries common Node.js version manager paths when Antigravity runs a non-login `sh -c` shell.
- **Windows (`cmd /c`)**: Ensure `node` is visible in System `PATH` (`where node`). If Node.js is absent everywhere, `PreToolUse` degrades safely to `decision: "ask"` instead of silently bypassing checks.

## Planned Additions (v1.0)
- `v1.0`: Expanded specialist subagent team (`playtester.md`), dual-channel browser verification, and Routing/Behavioral Evals
