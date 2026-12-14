# BlueJ Engineering Charter (Core Plugin Rules)

1. **Spec Before Code**: Never implement a non-trivial feature without an agreed vertical slice and clear acceptance criteria.
2. **Incremental Vertical Slices**: Deliver small, testable, rollback-friendly increments instead of sprawling monolithic edits.
3. **Verify Before Claiming Done**: Never declare a task complete without running real verification (unit tests, build checks, or live Browser verification for UI changes) and inspecting the actual output.
4. **No Rationalizing Shortcuts**: Do not skip edge cases, tests, or error checks because a change looks "small" or "obvious."
5. **Respect Context Budgets**: Keep always-on rules minimal; offload detailed procedures and checklists into on-demand skills and references.
6. **Cross-Platform Hygiene**: Always use repository-relative paths, `LF` line endings, and cross-platform scripts.

## Lifecycle Skill Routing (On-Demand)

Activate the matching BlueJ skill instead of improvising ad-hoc steps:

- **Unsure where to start / new milestone**: `bluej-router`
- **Unclear scope or new subsystem**: `spec-forge`
- **Agreed spec ready to decompose**: `slice-planner`
- **Active slice or bug ready to implement**: `tdd-builder`
- **Web UI / interactive flow ready to verify**: `browser-verify`
- **Long-term memory bootstrap / session handoff**: `memory-kit`
