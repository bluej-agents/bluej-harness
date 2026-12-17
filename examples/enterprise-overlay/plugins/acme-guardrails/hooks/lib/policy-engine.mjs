/**
 * Pure multi-tenant organization policy evaluator for Acme Guardrails (Layer 2 Overlay).
 * Zero external dependencies; deterministic across Windows and macOS/Linux.
 */

import path from 'node:path';

const NETWORK_EXFIL_RE = /\b(?:curl|wget|nc|ncat|netcat|scp|sftp|rsync)\b/i;

function toPosix(p) {
  return p.replace(/\\/g, '/');
}

function resolveTenantContext(input, policy) {
  const workspaceDir =
    (typeof input?.cwd === 'string' && input.cwd.trim()) ||
    (Array.isArray(input?.workspacePaths) && input.workspacePaths[0]) ||
    '';

  const normalizedWs = toPosix(workspaceDir);
  const match = /(?:^|\/)tenants\/([A-Za-z0-9._-]+)(?:\/|$)/.exec(normalizedWs);
  const tenantId = match ? match[1] : 'default';
  const tenantProfiles = policy?.tenants ?? {};
  const profile = tenantProfiles[tenantId] ?? tenantProfiles.default ?? {
    tier: 'restricted',
    allowSandboxBypass: false,
    denyNetworkCommands: true,
    forceAskCommands: [],
  };

  return { tenantId, workspaceDir, profile };
}

function matchesProtectedPath(relPosixPath, policy) {
  const cleanRel = relPosixPath.replace(/^\.\/+/, '');
  const base = path.posix.basename(cleanRel).toLowerCase();
  const allowedTemplates = new Set(
    (policy?.allowedEnvTemplates ?? []).map((t) => t.toLowerCase()),
  );
  if (allowedTemplates.has(base)) return false;

  const globs = Array.isArray(policy?.protectedPathGlobs) ? policy.protectedPathGlobs : [];
  for (const glob of globs) {
    if (glob.endsWith('/**')) {
      const prefix = glob.slice(0, -3);
      if (cleanRel === prefix || cleanRel.startsWith(`${prefix}/`)) {
        return true;
      }
    } else if (glob === '.env.*') {
      if (base.startsWith('.env.')) return true;
    } else if (glob === '.env') {
      if (base === '.env') return true;
    } else if (cleanRel === glob || cleanRel.endsWith(`/${glob}`)) {
      return true;
    }
  }
  return false;
}

export function evaluateOrgPolicy(input, policy) {
  const toolName = input?.toolCall?.name ?? '';
  const args = input?.toolCall?.args ?? {};
  const { tenantId, workspaceDir, profile } = resolveTenantContext(input, policy);

  if (toolName === 'write_file' || toolName === 'edit_file') {
    const rawTarget = typeof args.Path === 'string' ? args.Path.trim() : '';
    if (!rawTarget) {
      return {
        decision: 'deny',
        reason: `Acme Org Policy [${tenantId}]: Missing target file path.`,
      };
    }

    const normalizedRaw = toPosix(rawTarget);
    const baseRoot = workspaceDir ? path.resolve(workspaceDir) : '';
    const resolvedTarget = path.posix.isAbsolute(normalizedRaw) || /^[A-Za-z]:\//.test(normalizedRaw)
      ? path.resolve(normalizedRaw)
      : (baseRoot ? path.resolve(baseRoot, normalizedRaw) : path.resolve(normalizedRaw));

    if (baseRoot) {
      const rel = path.relative(baseRoot, resolvedTarget);
      const relPosix = toPosix(rel);
      if (relPosix.startsWith('..') || path.isAbsolute(rel)) {
        return {
          decision: 'deny',
          reason: `Acme Org Policy [${tenantId}]: Cross-tenant write blocked ("${rawTarget}" escapes workspace boundary).`,
        };
      }

      if (matchesProtectedPath(relPosix, policy)) {
        return {
          decision: 'deny',
          reason: `Acme Org Policy [${tenantId}]: Modifying org-protected path "${relPosix}" is forbidden.`,
        };
      }
    }

    return { decision: 'allow' };
  }

  if (toolName === 'run_command') {
    const cmd = typeof args.CommandLine === 'string' ? args.CommandLine : '';
    const bypassSandbox = args.BypassSandbox === true || args.BypassSandbox === 'true';

    if (bypassSandbox && profile.allowSandboxBypass === false) {
      return {
        decision: 'deny',
        reason: `Acme Org Policy [${tenantId}]: BypassSandbox is forbidden for "${profile.tier}" tenant tier.`,
      };
    }

    if (profile.denyNetworkCommands && NETWORK_EXFIL_RE.test(cmd)) {
      return {
        decision: 'deny',
        reason: `Acme Org Policy [${tenantId}]: Direct network transfer command is blocked for "${profile.tier}" tenant tier.`,
      };
    }

    const forceAskPatterns = Array.isArray(profile.forceAskCommands) ? profile.forceAskCommands : [];
    for (const pattern of forceAskPatterns) {
      if (new RegExp(pattern, 'i').test(cmd)) {
        return {
          decision: 'force_ask',
          reason: `Acme Org Policy [${tenantId}]: High-impact production command requires explicit human confirmation.`,
        };
      }
    }

    return { decision: 'allow' };
  }

  return { decision: 'allow' };
}
