---
name: browser-verify
description: >-
  Run Antigravity-native end-to-end functional, console, and visual UI acceptance using the
  built-in browser subagent. Use after implementing or modifying any web UI, interactive page,
  or frontend vertical slice before claiming completion. Do not substitute curl or unit tests alone.
---

# Browser Verify (Antigravity-Native E2E Acceptance)

Verify that a web application actually renders, responds to real user interactions, stays free of runtime/console errors, and looks right visually using Antigravity's built-in `browser` subagent.

## Prerequisites

Before opening the browser:
1. Ensure unit tests, typecheck, and build checks from `tdd-builder` are already green.
2. Review [anti-rationalization.md](../../references/anti-rationalization.md) — unit tests and `curl` checks never replace live browser verification for UI changes.

## Verification Protocol

### Step 1: Launch Local Server Cleanly
- Start the application's dev or preview server in background/daemon mode (e.g., Vite dev/preview server) using `run_command` with `IsDaemon: true`.
- Note the exact `http://localhost:<port>` URL from the server output. Do **not** probe the app via `curl` to avoid browser verification.

### Step 2: Prepare Deterministic Target & Flow
- Prefer a deterministic URL query or fixture mode when supported (e.g., `http://localhost:<port>/?seed=42`) so state, layout, and interactions are reproducible across runs.
- Define a crisp acceptance script before delegating:
  1. **Initial Render Check**: Key headings, controls, and interactive elements are visible and unclipped.
  2. **Console & Error Check**: Zero uncaught exceptions and zero console errors on load and during interaction.
  3. **Core User Flow**: Exact sequence of clicks, key presses, or form inputs to exercise the active slice's primary feature and at least one edge interaction.
  4. **State Assertion**: Concrete DOM text, counters, attributes, or status changes expected after each action.
  5. **Visual Capture**: Capture screenshots of the initial state and key post-action state(s) for inspection.

### Step 3: Delegate to the Built-In `browser` Subagent
- Invoke `invoke_subagent` with `TypeName: "browser"`, a clear task-specific `Role`, and the exact target URL + step-by-step acceptance criteria + explicit completion condition.
- Stop calling tools and wait for the browser subagent to report back (no polling).

### Step 4: Host-Verified Audit (Mandatory)
When the browser subagent replies:
1. **Verify Against `BROWSER_HOST_FACTS`**: Cross-check that the reported URL origin was actually visited and not blocked, and verify the exact screenshot path(s) listed by the host. Never treat unverified claims as fact.
2. **Inspect Visual Evidence**: Call `read_file` on the host-verified screenshot path(s) to check layout alignment, readability, contrast, overflow, and overlapping elements.
3. **Pass / Defect Decision**:
   - **PASS**: All user-flow assertions passed, console errors = 0, host facts match, and inspected screenshot shows clean layout.
   - **FAIL**: Record the exact failing step, console error, or visual defect, fix the root cause (via `tdd-builder`), and re-run `browser-verify` until green.

### Step 5: Clean Teardown & Summary
- Stop the background dev server task cleanly via `manage_task` when verification is complete (unless the user explicitly asked to keep it running).
- Report a concise verification summary: target URL, verified interaction steps, console error count, and visual check findings.
