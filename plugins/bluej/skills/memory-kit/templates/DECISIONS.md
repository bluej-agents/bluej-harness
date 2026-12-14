# Architectural & Product Decision Log (ADR)

> **Maintenance Rule**: Whenever a technical, architectural, workflow, or product decision is finalized, append a numbered `ADR-NNN` entry below — including **rejected alternatives and rationale** — so future sessions never re-litigate settled choices.

## Decision Index

| ID | Date | Status | Summary |
| :--- | :--- | :--- | :--- |
| [ADR-001](#adr-001) | YYYY-MM-DD | Accepted | Adopt 4-layer repository memory for cross-session continuity |

---

## <a id="adr-001"></a>ADR-001: Adopt 4-Layer Repository Memory

- **Date**: YYYY-MM-DD
- **Status**: Accepted
- **Context**: Long-running engineering work spans multiple agent sessions and machines. Relying on single giant chats causes context rot, repeated rediscovery, and forgotten constraints.
- **Decision**: Maintain four separated Markdown layers (`STATE.md`, `PRINCIPLES.md`, `DECISIONS.md`, `LOG.md`) backed by deterministic line-budget and cross-platform hygiene checks.
- **Rationale**: Separates high-churn working state (capped at <= 120 lines) from immutable principles, settled decisions, and append-only historical archives.
- **Rejected Alternatives**:
  - Single unbounded `NOTES.md`: grows monotonically until agents ignore critical constraints.
  - Chat-only memory: lost on every fresh session or machine switch.
