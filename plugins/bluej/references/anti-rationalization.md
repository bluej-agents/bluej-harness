# BlueJ Anti-Rationalization Reference

> On-demand guardrails for recognizing and stopping common agent shortcuts before they cause silent defects, context rot, or false completion claims.

## 1. The Excuse -> Counter-Action Table

Whenever any thought in the left column surfaces, treat it as a **stop signal** and execute the right column immediately.

| Rationalization / Excuse | Why It Fails | Mandatory Counter-Action |
| :--- | :--- | :--- |
| "This change is too small to need a spec or slice plan." | Small, unaligned changes accumulate hidden scope, broken invariants, and rework on step 3. | For any multi-file or behavior-changing task, write at least a 5-line scope + acceptance check before editing. |
| "I'll build all layers together — it's faster than vertical slicing." | Monolithic edits blow context budgets, delay first feedback, and turn rollback into guesswork. | Cut one thin, end-to-end testable slice first; verify it green before starting the next slice. |
| "I'll write the implementation first and add tests right after." | Tests written after code validate what the code happens to do, not what the spec requires, and rarely catch edge cases. | Write the failing test first (RED), observe it fail for the expected reason, then implement (GREEN). |
| "This helper / state transition is obvious; edge-case tests are overkill." | Boundary bugs (empty inputs, grid edges, zero/negative values, duplicate triggers, chain reactions) live almost exclusively in "obvious" code. | Add explicit boundary assertions for every rule in the slice test matrix before marking GREEN. |
| "The test failed because of a minor detail — let me loosen the assertion or mock it out." | Weakening assertions or over-mocking hides real regressions and creates false-green suites. | Fix the implementation or prove the spec itself changed; never weaken an assertion to make red turn green. |
| "TypeScript compiled / I re-read the diff, so it definitely works." | Static inspection cannot prove runtime behavior, integration wiring, or UI interactivity. | Run the real test suite and build command and inspect the actual stdout/stderr output. |
| "Tests passed before my last quick one-line tweak." | A one-line tweak is a new build; stale test output proves nothing about the current working tree. | Re-run the relevant test and build commands after the final edit. |
| "Unit tests passed, so the UI must be fine." | Pure logic tests cannot detect broken DOM bindings, CSS layout collapse, console exceptions, or dead click handlers. | Run live verification through the built-in Browser subagent for any UI or interactive change. |
| "One failing check is unrelated / pre-existing, so I'll ignore it." | Unverified assumptions about "pre-existing" failures mask newly introduced regressions. | Prove whether the failure predates your edits or fix it; never silently omit failures from your report. |
| "The conversation is huge, let me squeeze one more slice in before wrapping up." | Late-session context rot silently degrades rule adherence and verification rigor. | Close the current slice cleanly, hand off state, and recommend `/compact` or a fresh session for the next slice. |

---

## 2. Red-Flag Words to Self-Interrupt

Pause and re-verify whenever you catch yourself writing or thinking:
- *"should work"*, *"probably passes"*, *"looks correct"*, *"likely unrelated"*
- *"just a quick fix"*, *"trivial refactor"*, *"simple tweak"*
- *"I'll test it later"*, *"skipping for brevity"*, *"out of scope to verify"*

Replace every hedge with **observed evidence** from an executed command or verified browser run.

---

## 3. Verification Evidence Standard

A task may only be declared **Done** when all applicable checks are backed by fresh, observed evidence from the current working tree:

| Change Type | Minimum Required Evidence | Not Acceptable as Proof |
| :--- | :--- | :--- |
| **Pure logic / library** | Failing test observed first (RED), then passing test suite + typecheck/build (GREEN) | Reading code, compiling without tests, stale test run |
| **CLI / script / eval** | Executed with representative happy-path AND failure-path inputs; exit codes verified | Syntax check only (`node --check`) |
| **UI / web app** | Unit/build checks green + live Browser subagent run confirming user flow, zero console errors, host-verified origin facts, and inspected screenshot | Unit tests alone, `curl` HTML check, unverified screenshot claims |
| **Docs / config / plugin** | Structural validator / JSON parse / link integrity checks executed and green | Visual eyeball check alone |

---

## 4. Three-Strike Debugging Escalation

If two consecutive fix attempts fail to resolve the same test or runtime error:
1. **Stop patching symptoms.** Do not guess a third blind edit.
2. **Isolate the root cause** with a minimal failing reproduction test or direct state inspection.
3. **Re-check the spec and architectural boundary** — if an underlying assumption is broken, surface the finding clearly before making further edits.
