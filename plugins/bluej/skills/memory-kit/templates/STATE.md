# Project State Snapshot (Hot Working Memory)

> **Hard Constraint**: Keep this file strictly **<= 120 lines**. Archive finished milestones and detailed debugging history into `LOG.md` during every handoff so every fresh session boots in seconds.

- **Last Updated**: `YYYY-MM-DD`
- **Current Phase**: `Initial Setup`
- **Active Branch**: `main`
- **Active Task**: `Define first vertical slice`

---

## 1. Completed Milestones

- [x] **Bootstrap**: Initialized 4-layer repository memory (`STATE.md`, `PRINCIPLES.md`, `DECISIONS.md`, `LOG.md`).

---

## 2. In Progress

- None yet — select the top priority below to start.

---

## 3. Next Top 3 Priorities

1. Draft executable specification for the next vertical slice.
2. Implement and verify the slice with automated tests.
3. Run memory hygiene check before wrapping up or switching sessions.

---

## 4. Active Blockers & Open Risks

- None currently recorded.

---

## 5. Memory Map

| File | Layer | Maintenance Rule |
| :--- | :--- | :--- |
| `STATE.md` | Hot Working Memory | Overwrite in place; strictly <= 120 lines |
| `PRINCIPLES.md` | Immutable Principles | Append-only with date; never dilute prior intent |
| `DECISIONS.md` | Architectural Decisions | Append numbered `ADR-NNN` with rejected alternatives |
| `LOG.md` | Episodic Archive | Append-only history, completed work, and bug postmortems |
