# Tenant Workspace: `marketing-site` (Standard Tier)

Inherits both **BlueJ Core** (Layer 1) and **Acme Guardrails** (Layer 2) via `.agents/plugins.json`.

Active deterministic locks enforced by Layer 2 `PreToolUse`:
- Cross-tenant file writes outside `tenants/marketing-site/` -> `deny`
- Edits to `.agents/plugins.json`, `infra/prod/**`, `secrets/**`, `.env*` -> `deny`
- Normal frontend edits and commands inside `tenants/marketing-site/` -> `allow`
