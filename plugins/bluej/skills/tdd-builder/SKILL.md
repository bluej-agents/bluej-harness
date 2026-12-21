---
name: tdd-builder
description: >-
  Implement a defined vertical slice or bug fix using strict Red-Green-Refactor TDD, boundary
  hardening, and real command verification. Use when writing or modifying application code,
  pure logic engines, scripts, or bug fixes. Do not use for trivial typo fixes in comments or docs,
  and never skip tests or claim completion without fresh output.
---

# TDD Builder

Deliver one vertical slice (or well-scoped bug fix) through strict **Red -> Green -> Refactor -> Verify** cycles with zero unverified claims.

## Mandatory Execution Loop

### Step 0: Confirm Slice Contract
- Read the active slice's outcome, owned files, and test matrix (or write a concise 3–5 bullet test matrix if fixing a bug directly).
- Keep pure domain logic decoupled from UI/DOM/network layers so core rules run deterministically in unit tests.

### Step 1: RED — Write Failing Tests First
1. Author unit tests covering the slice's **happy path AND edge cases** (boundaries, invalid actions, ordering/priority, deterministic seed behavior).
2. For bug fixes, write a regression test that reproduces the exact bug before touching production code.
3. **Run the test runner now** and observe the test fail for the expected reason (missing behavior or reproduced bug — not a syntax typo).

### Step 2: GREEN — Minimal Clean Implementation
1. Implement only what is required to satisfy the failing tests and the active slice contract — resist adding deferred slice features.
2. **Run the test runner now** and confirm every new and existing test passes.
3. Never weaken assertions or mock away core logic to turn red into green.

### Step 3: REFACTOR & HARDEN
1. Clean up duplication, unclear naming, or leaky abstractions while keeping behavior identical.
2. Check every boundary condition against [anti-rationalization.md](../../references/anti-rationalization.md) — add missing edge-case tests if refactoring revealed any uncovered branch.
3. Run the **full verification suite** after the final edit:
   - Unit / integration test suite
   - Typecheck / linter (if configured)
   - Production build command (if configured)

### Step 4: Three-Strike Escalation Rule
If two consecutive attempts fail to fix the same test or build failure, stop patching blindly. Isolate the root cause with a minimal reproduction or state trace, verify underlying assumptions, and report any spec conflict before attempting a third change.

## Exit Gate (Verification Report)

Before declaring the slice implemented, verify and report:
- [ ] RED phase observed failing tests before implementation (or regression test reproduced bug).
- [ ] All tests, typecheck, and build commands were re-run **after the final edit**.
- [ ] Exact commands run and observed pass/fail counts are reported concisely (never summarize from memory).
- [ ] If the slice includes UI or interactive browser behavior, explicitly hand off to `browser-verify` before declaring end-to-end completion.
