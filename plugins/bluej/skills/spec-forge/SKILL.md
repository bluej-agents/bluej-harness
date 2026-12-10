---
name: spec-forge
description: >-
  Draft a lean, executable specification before writing code. Use when starting a new feature,
  subsystem, or product slice whose requirements, state rules, edge cases, or acceptance criteria
  are not yet locked down. Do not use for trivial typo fixes or already-specified bug patches.
---

# Spec Forge

Turn an idea or high-level requirement into a concise, testable specification that prevents mid-implementation guesswork and step-3 collapse.

## When to Ask vs. When to Draft

- Read relevant existing repository docs and code first so you never ask questions already answered in the codebase.
- If **genuine product or behavioral ambiguity** remains (e.g., conflicting rules, UX trade-offs, unclear scope), ask at most 2–4 high-leverage questions (with recommended defaults) and wait for alignment.
- If requirements are already clear enough to propose a concrete contract, draft the spec directly and highlight any explicit assumptions for quick user confirmation.

## Required Spec Sections

Keep the spec concise, concrete, and directly verifiable (prefer tables and bullet points over prose):

1. **Goal & User Outcome**: What problem this solves and what the user can do once shipped.
2. **Scope & Explicit Non-Goals**: What is strictly IN for this effort and what is deliberately OUT to prevent scope creep.
3. **Architecture & Module Boundary**:
   - Separate pure domain/state logic from UI, rendering, or external I/O wherever possible so core rules are fast and deterministic to unit test.
   - Identify key directories, modules, and interfaces.
4. **Core Data Contracts & Deterministic Rules**:
   - Define inputs, state shape, allowed transitions, and invariants.
   - If randomness, time, or external state is involved, specify deterministic seeding or injection hooks (e.g., `?seed=42` or injectable clock/RNG) for reliable testing.
5. **Edge Cases & Failure Modes**:
   - List at least 4–6 concrete boundary conditions (invalid inputs, empty states, ordering/priority rules, limits, rollback/undo, error states) and the exact expected behavior for each.
6. **Binary Acceptance Criteria**:
   - Write pass/fail checks split into **Automated Checks** (unit tests, typecheck, build) and **Live / Visual Checks** (user flows, zero console errors, layout assertions if UI-facing).

## Quality Gate Before Handoff

Before presenting the spec for approval, verify:
- [ ] Every requirement has a corresponding testable rule or acceptance criterion.
- [ ] Pure logic and UI/IO boundaries are explicitly separated.
- [ ] Explicit Non-Goals protect the implementation from gold-plating.
- [ ] Checked against [anti-rationalization.md](../../references/anti-rationalization.md) — no hand-waved edge cases ("handle appropriately", "works nicely").

## Output & Next Step

- Present the spec cleanly (or write it to the project's agreed spec location when requested).
- Wait for user confirmation or requested adjustments before coding.
- Once agreed, hand off to `slice-planner` to break the spec into vertical slices (or directly to `tdd-builder` if the spec is already a single small slice).
