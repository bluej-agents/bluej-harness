---
name: slice-planner
description: >-
  Break an agreed specification into small, independently testable vertical slices with explicit
  file ownership, test matrices, and verification commands. Use after spec-forge (or whenever a
  spec exists) and before writing implementation code. Do not use before requirements are aligned.
---

# Slice Planner

Decompose a specification into an ordered sequence of thin **Vertical Slices** so every increment delivers working, verifiable behavior without monolithic diffs.

## Vertical Slice Principles

1. **Thin End-to-End First**: Slice 1 must prove the full architecture spine (minimal working domain logic + minimal runnable entry point or UI) rather than building an isolated horizontal layer that cannot be tested end-to-end.
2. **Small & Rollback-Friendly**: Each slice should fit comfortably in a single focused session and leave the repository building and all tests passing when done.
3. **Strict Slice Boundaries**: Every slice must name what it **owns** and what it **explicitly defers** to later slices.
4. **Test-First Ready**: Each slice must list concrete test cases (happy path + edge cases) so `tdd-builder` can immediately write failing tests (RED) without inventing requirements.

## Required Plan Format

For each planned slice, output:

```markdown
### Slice N: <Short Outcome-Focused Title>
- **Outcome**: One sentence describing the new verifiable capability.
- **Owned Modules / Files**: Exact repository-relative paths to create or modify.
- **Deferred (Out of Scope for This Slice)**: Features intentionally left for later slices.
- **Test Matrix (for `tdd-builder`)**:
  - Happy path: <concrete input -> expected state/output>
  - Edge cases: <at least 2-3 boundary inputs -> expected behavior>
- **Verification Gate**:
  - Automated: `<exact test / typecheck / build commands>`
  - Live UI (if applicable): `<exact Browser user flow & assertions>`
- **Done Definition**: Binary criteria proving this slice is shippable.
```

## Planning Checklist

Before locking the slice plan, verify:
- [ ] Slice 1 delivers a minimal runnable skeleton with real passing tests (no dead scaffolding).
- [ ] Dependencies flow strictly forward (Slice N never depends on Slice N+1).
- [ ] Every acceptance criterion from the spec maps to at least one slice.
- [ ] No slice mixes unrelated refactors with core feature delivery.
- [ ] Reviewed against [anti-rationalization.md](../../references/anti-rationalization.md) to ensure no slice is secretly a monolith.

## Output & Next Step

- Present the slice roadmap and confirm which slice to execute first (default: Slice 1).
- Hand off the active slice to `tdd-builder` for disciplined Red-Green-Refactor execution.
- After each slice closes and passes verification, pause to confirm before advancing to the next slice (and recommend a fresh session or `/compact` if context has grown heavy).
