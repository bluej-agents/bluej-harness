---
name: memory-kit
description: >-
  Bootstrap, maintain, and audit 4-layer long-term repository memory (hot state, immutable
  principles, ADR decision log, and episodic archive) for cross-session and cross-device continuity.
  Use when starting a long-running project, resuming across fresh sessions, or wrapping up a milestone.
---

# BlueJ Memory Kit

Turn any Git repository into a deterministic, **zero-amnesia external brain** so fresh agent sessions recover full context in seconds without suffering context rot across long chats or machine switches.

## 1. The 4-Layer Memory Architecture

Separate durable knowledge by update frequency and immutability instead of dumping everything into one unbounded notes file:

| Layer | Default File | Mutability | Budget / Rule | Read Timing |
| :--- | :--- | :--- | :--- | :--- |
| **1. Hot Working Memory** | `memory/STATE.md` | Overwrite in place | Hard cap **<= 120 lines** | Every cold start |
| **2. Immutable Principles** | `memory/PRINCIPLES.md` | Append-only (dated) | Never dilute prior intent | Every cold start |
| **3. Architectural Decisions** | `memory/DECISIONS.md` | Append-only (`ADR-NNN`) | Unique IDs + rejected options | Every cold start |
| **4. Episodic Archive** | `memory/LOG.md` | Append-only journal | Unbounded archive | On demand only |

Bundled templates: [STATE.md](templates/STATE.md), [PRINCIPLES.md](templates/PRINCIPLES.md), [DECISIONS.md](templates/DECISIONS.md), [LOG.md](templates/LOG.md), and the lean cold-start boot snippet [AGENTS-coldstart.md](templates/AGENTS-coldstart.md).

## 2. Quick Bootstrap (30 Seconds)

Run the zero-dependency cross-platform initializer [init-memory.mjs](scripts/init-memory.mjs) from the target repository root:

```bash
node plugins/bluej/skills/memory-kit/scripts/init-memory.mjs --with-agents
```

Useful flags:
- `--dir <rel-path>` — Store the 4 memory layers under a custom repository-relative directory (default: `memory`).
- `--dry-run` — Preview planned file creations without writing to disk.
- `--force` — Overwrite existing memory files (by default, existing files are safely skipped).
- `--json` — Emit machine-readable JSON output.

## 3. Operating Protocol

### A. Cold-Start Boot (Start of Every Fresh Session)
1. Read `STATE.md`, `PRINCIPLES.md`, and `DECISIONS.md` in order.
2. Do **not** read `LOG.md` upfront unless investigating a past bug or historical rationale.
3. Align with the user in **3-5 sentences** (current milestone, active constraints, immediate next step) before proposing plans or editing files.

### B. Continuous Persistence (Before Ending Any Slice or Switching Machines)
Update only the layers affected by the session:
- **New durable principle or boundary** -> append with `[YYYY-MM-DD]` to `PRINCIPLES.md`.
- **Finalized architectural/product decision** -> append the next `ADR-NNN` entry (including rejected alternatives) to `DECISIONS.md`.
- **Milestone progress, priorities, or blockers changed** -> update `STATE.md` in place; archive finished history into `LOG.md` so `STATE.md` stays **<= 120 lines**.
- **Real bug or regression resolved** -> append root cause and verification evidence to `LOG.md`.

### C. Deterministic Anti-Bloat & Hygiene Audit (Mandatory Exit Gate)
Run [check-memory.mjs](scripts/check-memory.mjs) and resolve every failure until it exits `0`:

```bash
node plugins/bluej/skills/memory-kit/scripts/check-memory.mjs
```

The auditor deterministically enforces:
- All 4 memory layers exist
- `STATE.md` stays within the 120-line budget (configurable via `--max-state-lines`)
- Root `AGENTS.md` (when present) stays within `<= 6 KB` and `<= 100 lines`
- Zero duplicate `ADR-NNN` headings in `DECISIONS.md`
- Zero `CRLF` line endings and zero hardcoded local absolute paths

## 4. Anti-Rationalization Checks

Consult [anti-rationalization.md](../../references/anti-rationalization.md) whenever tempted to skip memory handoff:
- Never leave finalized decisions or user boundaries trapped only in chat history.
- Never let `STATE.md` drift past 120 lines ("it is only 135 lines") — archive completed milestones to `LOG.md` immediately.
- Never claim handoff is clean without executing `check-memory.mjs` and observing exit code `0`.
