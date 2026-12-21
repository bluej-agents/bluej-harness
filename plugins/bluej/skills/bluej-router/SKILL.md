---
name: bluej-router
description: >-
  Entrypoint router for the BlueJ engineering workflow. Use when starting a new feature,
  project milestone, complex bug fix, or UI build to pick the right lifecycle phase
  (spec-forge, slice-planner, tdd-builder, or browser-verify) instead of jumping straight into code.
  Do not use for trivial typo fixes or conceptual Q&A.
---

# BlueJ Workflow Router

Select the right BlueJ lifecycle phase for the current task so work stays structured, incremental, and verifiable from start to finish.

## Phase Selection Matrix

Inspect the user request and the repository state first, then route to exactly one primary phase:

| Current Situation | Route To | Gate Before Moving On |
| :--- | :--- | :--- |
| New feature, unclear requirements, new module, or architecture change with no agreed spec | `spec-forge` | Written spec with scope, non-goals, invariants, and binary acceptance criteria agreed by user |
| Spec exists and is agreed, but work is too large for a single focused increment | `slice-planner` | Ordered vertical slices with owned files, test matrix, and verification commands |
| Active vertical slice (or well-scoped bug with a clear reproduction) is ready to implement | `tdd-builder` | Red-Green-Refactor cycle complete; tests, typecheck, and build all green after final edit |
| Interactive UI / web app change is built and needs live functional + visual verification | `browser-verify` | Local server run, built-in Browser subagent flow verified against host facts, zero console errors, screenshot inspected |
| Purely mechanical 1-file edit (typo, comment, obvious config tweak) with zero behavioral ambiguity | Direct edit + targeted check | Run relevant lint/test/structural check; never skip verification |

## Routing Protocol

1. **Assess Complexity Honestly**:
   - If the task touches core business logic, state machines, multiple modules, or user-facing flows, do **not** bypass `spec-forge` and `slice-planner`.
   - Consult [anti-rationalization.md](../../references/anti-rationalization.md) if you feel tempted to label a multi-file feature "small enough to just code."
2. **Check Existing Artifacts First**:
   - Look for existing specs, plans, or active test suites in the workspace before creating duplicates.
   - If a valid spec already exists, skip `spec-forge` and route directly to `slice-planner` or `tdd-builder`.
3. **Declare the Route Briefly**:
   - State the chosen phase and the exit gate in 1–2 sentences, then execute the selected skill immediately.
4. **Enforce One Slice Per Focus Loop**:
   - Finish and verify the current vertical slice before starting the next.
   - If a session grows long after closing a slice, recommend `/compact` or a fresh session before beginning the next slice to prevent context rot.

## Do Not

- Do not write production code for an unspecified non-trivial feature before aligning on scope and acceptance criteria.
- Do not bundle planning, implementation, and unverified visual claims into one giant unverified turn.
- Do not claim a workflow phase is complete without checking its exit gate.
