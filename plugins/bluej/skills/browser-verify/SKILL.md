---
name: browser-verify
description: >-
  Run dual-channel end-to-end functional, console, and visual UI acceptance using Antigravity's
  built-in browser subagent with structured Chrome DevTools MCP and zero-dependency Node CDP
  fallbacks. Use after implementing or modifying any web UI, interactive page, or responsive
  layout before claiming completion. Do not substitute curl or unit tests alone.
---

# Browser Verify (Dual-Channel Fail-Closed E2E Acceptance)

Verify that a web application genuinely renders, responds to real user interactions, emits zero runtime/console/network errors, and looks right across target viewports before claiming completion.

## Prerequisites

1. Ensure unit tests, typecheck, and production build checks from `tdd-builder` are already green.
2. Review [anti-rationalization.md](../../references/anti-rationalization.md) — unit tests and `curl` HTML fetches never replace live browser verification.

## Dual-Channel Selection Policy (Fail-Closed)

Always select the highest available real-browser channel in strict priority order:

| Priority | Channel | When to Use | Mandatory Evidence |
| :--- | :--- | :--- | :--- |
| **1 (Primary)** | **Channel A — Built-In `browser` Subagent** | Default for every UI verification in Antigravity | Host-verified `BROWSER_HOST_FACTS` origin + 0 console errors + screenshots inspected via `read_file` |
| **2 (Fallback B1)** | **Channel B1 — Chrome DevTools MCP** | Only when Channel A hits a documented host block (`ISOLATED_WORLD_UNAVAILABLE`, `localhost` permission timeout, or missing `browser` subagent) AND Chrome DevTools MCP tools are active | `list_console_messages` (0 errors) + `take_snapshot` / interaction assertions + `take_screenshot` inspected via `read_file` |
| **3 (Fallback B2)** | **Channel B2 — Native Node CDP (`scripts/cdp-smoke.mjs`)** | Only when Channel A is blocked AND Chrome DevTools MCP is unavailable in the active session | `BROWSER_VERIFY_EVIDENCE` JSON (`ok: true`, 0 console/page/network errors) + screenshots inspected via `read_file` |
| **Fail-Closed** | **None Available** | All real browser channels failed or blocked | Stop and report `BLOCKED` with exact error; **never** claim UI passed from unit tests or `curl` |

## Verification Protocol

### Step 1: Launch Local Server Cleanly
- Start the app dev or preview server in daemon mode (`run_command` with `IsDaemon: true`) and capture the exact `http://localhost:<port>` (or `http://127.0.0.1:<port>`) URL.
- Prefer a deterministic query string or fixture mode (e.g., `?seed=42`) so layout and interactions are repeatable.

### Step 2: Define the Acceptance Script
Prepare concrete, binary assertions before opening the browser:
1. **Initial Render**: Key landmarks, controls, and interactive surfaces are visible and unclipped.
2. **Error Hygiene**: `0` console errors, `0` uncaught page exceptions, `0` failed network requests.
3. **Core Interactive Flow**: Real pointer/click actions covering the primary feature plus at least one error/edge path.
4. **Responsive Layout**: Verify desktop and mobile viewports (e.g., `1280x800` and `390x844`) with zero horizontal overflow (`scrollWidth <= clientWidth`).
5. **Visual Capture**: Save PNG screenshots of initial, mid-interaction, and responsive states.

### Step 3: Execute Primary or Fallback Channel

#### Channel A — Built-In `browser` Subagent (Default)
- Call `invoke_subagent` with `TypeName: "browser"`, a clear `Role`, the target URL, step-by-step assertions, and screenshot goals.
- Wait reactively for completion (no polling), then cross-check `BROWSER_HOST_FACTS` against the target origin and screenshot paths.

#### Channel B1 — Chrome DevTools MCP (Fallback)
- Record why Channel A was blocked.
- Use `new_page` -> `wait_for` -> `take_snapshot` -> `click`/`fill` -> `list_console_messages` -> `take_screenshot` (saving PNGs to a workspace scratch or temp folder).

#### Channel B2 — Zero-Dependency Node CDP Runner (Fallback)
- Record why Channel A (and B1 if absent) was blocked.
- Write a JSON step file and run:
  ```bash
  node plugins/bluej/skills/browser-verify/scripts/cdp-smoke.mjs \
    --url http://127.0.0.1:5173/?seed=42 \
    --steps <steps.json> \
    --out-dir <output-dir> \
    --viewport 1280x800
  ```
- Supported step actions: `viewport`, `wait`, `click`, `assertText`, `assertAttr`, `assertNoHorizontalOverflow`, `eval`, `screenshot`.
- Verify process exit code `0` and `ok: true` with zero `consoleErrors`, `pageErrors`, and `networkErrors`.

### Step 4: Mandatory Visual Inspection (`read_file`)
- Call `read_file` on **every** captured screenshot path regardless of channel.
- Check alignment, contrast, typography clipping, z-index overlap, and mobile fit.
- If any functional assertion, console check, or visual check fails: fix via `tdd-builder` and re-verify until green.

### Step 5: Clean Teardown & Summary
- Stop the background dev server cleanly via `manage_task`.
- Report: active channel used (and fallback reason if Channel B), verified URL & viewports, executed step summary, error counts (`console/page/network`), and concrete visual findings from inspected screenshots.
