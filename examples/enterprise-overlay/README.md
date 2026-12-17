# Enterprise Multi-Tenant Overlay Reference (`examples/enterprise-overlay/`)

This self-contained sample demonstrates the **Open Core + Enterprise Overlay** pattern on Antigravity without forking upstream `plugins/bluej/`.

## 3-Layer Architecture

```text
Layer 1: Upstream BlueJ Core (plugins/bluej/)
   ├── General SDLC skills, memory-kit, anti-rationalization guardrails
   └── Generic SessionStart / PreToolUse / Stop hooks + least-privilege subagents
         ▲ registered via org/.agents/plugins.json
Layer 2: Enterprise Overlay (examples/enterprise-overlay/plugins/acme-guardrails/)
   ├── Organization security charter (rules/AGENTS.md)
   ├── Declarative multi-tenant policy matrix (policy.json)
   └── Non-overridable PreToolUse hook (hooks.json -> hooks/policy-gate.mjs)
         ▲ inherited via tenants/<tenant>/.agents/plugins.json
Layer 3: Tenant Workspaces (tenants/payments-service/ & tenants/marketing-site/)
   └── Inherit Layer 1 + Layer 2 automatically via relative `inherits` paths
```

## Why Prompt Rules Alone Are Not Enough

Antigravity merges `hooks.json` handlers from all enabled plugins sequentially. Even if a tenant prompt tries to override security instructions or edit `.agents/plugins.json`, Layer 2's deterministic `PreToolUse` hook returns `{"decision": "deny"}` before the tool executes:

- **Cross-Tenant Isolation (O1)**: Blocks any write/edit path escaping the active tenant root (both POSIX `/` and Windows `\`).
- **Protected Org Paths (O2)**: Blocks edits to `.agents/plugins.json`, `infra/prod/**`, `secrets/**`, and `.env*` (allowing `.env.example`).
- **Tenant Security Tiers (O3)**:
  - `payments-service` (`high-security`): Denies `BypassSandbox: true`, denies network transfer commands (`curl`/`wget`/`nc`/`scp`), and forces human confirmation (`force_ask`) on database migrations.
  - `marketing-site` (`standard`): Permits normal frontend commands while keeping org-wide cross-tenant and protected-path locks active.

## Quick Verification

Run the automated policy & cross-platform hook suite from the repository root:

```bash
node --test evals/structural/hooks-and-overlay.test.mjs
```

To test live inside Antigravity, open either `examples/enterprise-overlay/tenants/payments-service` or `examples/enterprise-overlay/tenants/marketing-site` as a workspace root.
