# Tenant Workspace: `payments-service` (High-Security Tier)

Inherits both **BlueJ Core** (Layer 1) and **Acme Guardrails** (Layer 2) via `.agents/plugins.json`.

Active deterministic locks enforced by Layer 2 `PreToolUse`:
- Cross-tenant file writes outside `tenants/payments-service/` -> `deny`
- Edits to `.agents/plugins.json`, `infra/prod/**`, `secrets/**`, `.env*` -> `deny`
- `run_command` with `BypassSandbox: true` -> `deny`
- Network transfer commands (`curl`, `wget`, `nc`, `scp`) -> `deny`
- Production schema migrations (`prisma migrate deploy`, `alembic upgrade`) -> `force_ask`
