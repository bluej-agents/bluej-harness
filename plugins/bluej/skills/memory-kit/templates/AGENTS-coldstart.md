# Repository Agent Cold-Start & Memory Protocol

> Keep this root `AGENTS.md` strictly lean (<= 100 lines / <= 6 KB) to protect always-on context budgets.

## 1. Cold-Start Boot Protocol (Mandatory on Every New Session)

Before proposing plans or editing files in a new conversation:

1. Read these three memory files in order:
   - `{{MEMORY_DIR}}/STATE.md` (hot working state, strictly <= 120 lines)
   - `{{MEMORY_DIR}}/PRINCIPLES.md` (immutable principles & red lines)
   - `{{MEMORY_DIR}}/DECISIONS.md` (settled `ADR-NNN` decision log)
2. Read `{{MEMORY_DIR}}/LOG.md` **on demand** only when investigating history or past bugs.
3. Reply with a concise **3-5 sentence recap** (current milestone, active constraints, immediate next step), then proceed.

## 2. Continuous Memory Persistence (Zero-Amnesia Rule)

Before wrapping up any meaningful slice or switching machines:

- **Durable principle / boundary** -> append with date to `{{MEMORY_DIR}}/PRINCIPLES.md` (never dilute).
- **Finalized architectural or product choice** -> append numbered `ADR-NNN` (with rejected alternatives) to `{{MEMORY_DIR}}/DECISIONS.md`.
- **Completed milestones, priorities, or blockers changed** -> update `{{MEMORY_DIR}}/STATE.md` and keep it strictly **<= 120 lines** (archive finished history into `{{MEMORY_DIR}}/LOG.md`).
- **Run the hygiene audit** (`check-memory.mjs`) and confirm exit code `0` before committing.

## 3. Cross-Platform Hygiene

- Use repository-relative paths only (never hardcode local home directories or drive letters).
- Use `LF` line endings across all text files.
