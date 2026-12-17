# Acme Engineering Security & Multi-Tenant Overlay Charter

This organization-level rule bundle overlays on top of BlueJ Core via `.agents/plugins.json` inheritance without forking upstream BlueJ.

1. **Tenant Isolation Is Mandatory**: Never read, write, or reference files outside the active tenant workspace root.
2. **Policy Configs Are Immutable**: Never modify `.agents/plugins.json`, `infra/prod/**`, or `secrets/**` from a tenant session.
3. **Sandboxed Execution**: High-security tenants (`payments-service`) must run commands strictly inside the sandbox and must never exfiltrate data over ad-hoc shell tools (`curl`, `wget`, `nc`, `scp`).
4. **Human Approval for Production Migrations**: Any schema migration deployment (`prisma migrate deploy`, `alembic upgrade`) requires explicit human confirmation (`force_ask`).
