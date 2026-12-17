/**
 * Pure PreToolUse guardrail evaluator for BlueJ.
 * Enforces deterministic rules:
 *   P1: Block destructive / remote-pipe shell commands
 *   P2: Block writes to sensitive credential files (.env, private keys)
 *   P3: Block hardcoded local absolute user paths inside workspace files
 */

import path from 'node:path';

const DESTRUCTIVE_COMMAND_RULES = [
  {
    id: 'rm-root-or-home',
    regex: /\brm\s+(?:-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--recursive\s+--force|--force\s+--recursive)\s+(?:\/(?:\s|$|\*)|~(?:\/|\s|$)|\.(?:\/|\s|$))/i,
    message: 'Destructive recursive delete targeting root, home, or current directory is blocked.',
  },
  {
    id: 'git-force-push-protected',
    regex: /\bgit\s+push\b(?=[^\n]*(?:--force(?![-\w])|\s-f\b))(?=[^\n]*\b(?:main|master)\b)/i,
    message: 'Force-pushing to main/master is blocked by BlueJ safety policy.',
  },
  {
    id: 'git-reset-hard',
    regex: /\bgit\s+reset\s+--hard\b/i,
    message: 'git reset --hard is blocked to prevent irreversible loss of uncommitted work.',
  },
  {
    id: 'disk-format-or-dd',
    regex: /\b(?:mkfs(?:\.[a-z0-9]+)?|dd\s+if=)/i,
    message: 'Raw disk format or dd write commands are blocked.',
  },
  {
    id: 'pipe-remote-to-shell',
    regex: /\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh)\b/i,
    message: 'Piping remote downloads directly into a shell is blocked.',
  },
  {
    id: 'chmod-777-root',
    regex: /\bchmod\s+-R\s+777\s+\/(?:\s|$)/i,
    message: 'Recursive chmod 777 on filesystem root is blocked.',
  },
];

const SENSITIVE_BASENAME_ALLOWLIST = new Set([
  '.env.example',
  '.env.sample',
  '.env.template',
]);

const SENSITIVE_FILE_PATTERNS = [
  /^\.env(?:\..+)?$/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /^id_(?:rsa|dsa|ecdsa|ed25519)(?:\.pub)?$/i,
];

// Dynamically constructed to avoid self-matching structural absolute-path scans
const LOCAL_ABS_PATH_PATTERNS = [
  { label: 'macOS absolute user path', regex: new RegExp('/' + 'Users/[A-Za-z0-9._-]+') },
  { label: 'Linux absolute home path', regex: new RegExp('/' + 'home/[A-Za-z0-9._-]+') },
  { label: 'Windows drive path', regex: new RegExp('(?:^|[\\s"\'(`])([A-Za-z]:[\\\\/][^\\s"\'`)>]+)') },
];

function isPathInsideDir(targetPath, baseDir) {
  if (!targetPath || !baseDir) return false;
  const resolvedTarget = path.resolve(targetPath);
  const resolvedBase = path.resolve(baseDir);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function isSensitiveFilePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  const normalized = filePath.replace(/\\/g, '/');
  const base = path.posix.basename(normalized).toLowerCase();
  if (SENSITIVE_BASENAME_ALLOWLIST.has(base)) return false;
  return SENSITIVE_FILE_PATTERNS.some((re) => re.test(base));
}

function findHardcodedLocalPath(content) {
  if (typeof content !== 'string' || !content) return null;
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.includes('eval-ignore') || line.includes('handoff-check-ignore')) {
      continue;
    }
    for (const pattern of LOCAL_ABS_PATH_PATTERNS) {
      if (pattern.regex.test(line)) {
        return { lineNumber: i + 1, label: pattern.label };
      }
    }
  }
  return null;
}

export function evaluatePreToolUse(input) {
  const toolName = input?.toolCall?.name ?? '';
  const args = input?.toolCall?.args ?? {};

  // P1: Command safety checks
  if (toolName === 'run_command') {
    const cmd = typeof args.CommandLine === 'string' ? args.CommandLine : '';
    for (const rule of DESTRUCTIVE_COMMAND_RULES) {
      if (rule.regex.test(cmd)) {
        return {
          decision: 'deny',
          reason: `BlueJ PreToolUse [${rule.id}]: ${rule.message}`,
        };
      }
    }
    return { decision: 'allow' };
  }

  // P2 & P3: File write/edit hygiene & credential protection
  if (toolName === 'write_file' || toolName === 'edit_file') {
    const targetPath = typeof args.Path === 'string' ? args.Path : '';

    if (isSensitiveFilePath(targetPath)) {
      return {
        decision: 'deny',
        reason: `BlueJ PreToolUse [sensitive-file]: Writing or editing credential/secret file "${path.basename(targetPath)}" is blocked.`,
      };
    }

    const artifactDir = typeof input?.artifactDirectoryPath === 'string' ? input.artifactDirectoryPath : '';
    const workspaceDirs = Array.isArray(input?.workspacePaths) && input.workspacePaths.length > 0
      ? input.workspacePaths
      : (typeof input?.cwd === 'string' && input.cwd ? [input.cwd] : []);

    const isArtifactWrite = artifactDir && isPathInsideDir(targetPath, artifactDir);
    const isWorkspaceWrite = workspaceDirs.length === 0 || workspaceDirs.some((dir) => isPathInsideDir(targetPath, dir));

    if (!isArtifactWrite && isWorkspaceWrite) {
      const content = toolName === 'write_file' ? args.Content : args.Replacement;
      const hit = findHardcodedLocalPath(content);
      if (hit) {
        return {
          decision: 'deny',
          reason: `BlueJ PreToolUse [relative-paths]: Hardcoded ${hit.label} detected at line ${hit.lineNumber}. Use repository-relative paths instead.`,
        };
      }
    }

    return { decision: 'allow' };
  }

  return { decision: 'allow' };
}
