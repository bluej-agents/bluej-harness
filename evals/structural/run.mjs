#!/usr/bin/env node
/**
 * BlueJ Structural Eval Suite (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Validates:
 *   1. Antigravity plugin.json schema & workspace .agents/plugins.json registration
 *   2. Context budget caps (AGENTS.md, plugin rules/AGENTS.md, SKILL.md, docs/STATUS.md)
 *   3. Core skills inventory, YAML frontmatter syntax, kebab-case naming & descriptions
 *   4. Shared references & local markdown link integrity inside plugins/bluej/
 *   5. Cross-platform hygiene (LF, zero absolute paths, no .sh/.bat/.ps1 scripts)
 *   6. Plugin isolation (zero repo-private leaks) & ADR-007 English-only discipline
 *
 * Usage:
 *   node evals/structural/run.mjs
 *   node evals/structural/run.mjs --json
 *   node evals/structural/run.mjs --root <path>
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..', '..');

const REQUIRED_CORE_SKILLS = [
  'bluej-router',
  'spec-forge',
  'slice-planner',
  'tdd-builder',
  'browser-verify',
  'memory-kit',
];

const REQUIRED_CORE_SUBAGENTS = [
  'bluej-readonly-auditor',
  'bluej-diff-reviewer',
  'bluej-playtester',
  'bluej-scoped-implementer',
];

const BUILTIN_SUBAGENT_NAMES = new Set([
  'self',
  'research',
  'browser',
  'deepagent',
  'review-agent',
  'image-generator',
]);

const FLAT_HOOK_EVENTS = new Set([
  'SessionStart',
  'PreInvocation',
  'PostInvocation',
  'Stop',
]);

const GROUPED_HOOK_EVENTS = new Set([
  'PreToolUse',
  'PostToolUse',
]);

const WRITE_OR_EXEC_TOOLS = new Set([
  'write_file',
  'edit_file',
  'run_command',
  'manage_task',
]);

const FILE_MUTATION_TOOLS = new Set([
  'write_file',
  'edit_file',
]);

const ALLOWED_PLUGIN_MANIFEST_KEYS = new Set([
  'name',
  'displayName',
  'version',
  'description',
  'logo',
  'suggestedPrompts',
  'author',
  'homepage',
  'repository',
  'disabled',
]);

const ALLOWED_LOGO_EXTS = new Set(['.png', '.svg', '.jpg', '.jpeg', '.webp']);
const FORBIDDEN_SCRIPT_EXTS = new Set(['.sh', '.bat', '.cmd', '.ps1']);
const IGNORED_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', 'coverage', '.vite']);
const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico',
  '.woff', '.woff2', '.ttf', '.otf',
  '.mp3', '.ogg', '.wav', '.mp4', '.mov', '.mkv', '.avi',
  '.pdf', '.zip', '.gz', '.tar',
]);

const BUDGETS = {
  rootAgentsBytes: 6 * 1024,
  rootAgentsLines: 100,
  pluginRulesBytes: 8 * 1024,
  skillBytes: 10 * 1024,
  statusLines: 120,
  minDescriptionChars: 30,
  maxDescriptionChars: 500,
};

const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const CJK_RE = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/;

// Constructed dynamically to avoid self-matching during path hygiene scans
const ABS_PATH_PATTERNS = [
  { label: 'macOS absolute user path', regex: new RegExp('/' + 'Users/[A-Za-z0-9._-]+', 'g') },
  { label: 'Linux absolute home path', regex: new RegExp('/' + 'home/[A-Za-z0-9._-]+', 'g') },
  { label: 'Windows drive path', regex: new RegExp('(?:^|[\\s"\'(`])([A-Za-z]:[\\\\/][^\\s"\'`)>]+)', 'g') },
];

const PLUGIN_LEAK_TOKENS = [
  'FOUNDER_NOTES',
  'Neon Protocol',
  '\u9713\u8679\u534f\u8bae',
  'docs/DEVLOG.md',
  'docs/STATUS.md',
  'docs/DECISIONS.md',
  'docs/VISION_AND_SPEC.md',
  'docs/ARCHITECTURE.md',
  'session-handoff',
];

function parseArgs(argv) {
  let rootDir = DEFAULT_ROOT;
  let jsonOutput = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--root') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error('--root requires a directory path argument');
      }
      rootDir = path.resolve(next);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node evals/structural/run.mjs [--json] [--root <dir>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { rootDir, jsonOutput };
}

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, result);
    } else if (entry.isFile()) {
      result.push(fullPath);
    }
  }
  return result;
}

function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { error: 'Missing opening YAML frontmatter delimiter ("---" on line 1).' };
  }

  const lines = normalized.split('\n');
  let endIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') {
      endIndex = i;
      break;
    }
  }

  if (endIndex === -1) {
    return { error: 'Missing closing YAML frontmatter delimiter ("---").' };
  }

  const fmLines = lines.slice(1, endIndex);
  const fields = {};
  let i = 0;

  while (i < fmLines.length) {
    const rawLine = fmLines[i];
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) {
      i += 1;
      continue;
    }

    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(rawLine);
    if (!match) {
      return { error: `Invalid YAML frontmatter line ${i + 2}: "${rawLine}"` };
    }

    const key = match[1];
    const rest = match[2].trim();

    if (rest === '>' || rest === '>-' || rest === '|' || rest === '|-') {
      const blockLines = [];
      i += 1;
      while (i < fmLines.length && (/^\s+/.test(fmLines[i]) || fmLines[i].trim() === '')) {
        blockLines.push(fmLines[i].trim());
        i += 1;
      }
      const joiner = rest.startsWith('>') ? ' ' : '\n';
      fields[key] = blockLines.filter((l) => l.length > 0).join(joiner).trim();
    } else {
      let value = rest;
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
        (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
      ) {
        value = value.slice(1, -1);
      }
      fields[key] = value;
      i += 1;
    }
  }

  const body = lines.slice(endIndex + 1).join('\n').trim();
  return { fields, body };
}

function parseInlineList(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null;
  const inner = trimmed.slice(1, -1).trim();
  if (!inner) return [];
  return inner
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
    .filter((item) => item.length > 0);
}

function validateHooksManifest(hooksFilePath, pluginBaseDir, relLabel) {
  const errors = [];
  let handlerCount = 0;

  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(hooksFilePath, 'utf8'));
  } catch (err) {
    return { errors: [`${relLabel}: invalid JSON (${err.message}).`], handlerCount: 0 };
  }

  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg) || Object.keys(cfg).length === 0) {
    return { errors: [`${relLabel}: root must be a non-empty JSON object keyed by hook name.`], handlerCount: 0 };
  }

  const checkHandler = (handler, context) => {
    handlerCount += 1;
    if (!handler || typeof handler !== 'object' || Array.isArray(handler)) {
      errors.push(`${context}: handler must be an object.`);
      return;
    }
    if (handler.type !== undefined && handler.type !== 'command') {
      errors.push(`${context}: unsupported handler type "${handler.type}" (only "command" is supported).`);
    }
    if (typeof handler.command !== 'string' || !handler.command.trim()) {
      errors.push(`${context}: missing non-empty "command".`);
      return;
    }
    const cmd = handler.command.trim();
    const scriptMatch = /\bnode\s+(hooks\/[^\s"'|&;]+\.mjs)\b/.exec(cmd);
    if (!scriptMatch) {
      errors.push(`${context}: command must invoke a plugin-relative Node.js ESM script under hooks/*.mjs.`);
    } else {
      const scriptPath = path.resolve(pluginBaseDir, scriptMatch[1]);
      if (!fs.existsSync(scriptPath)) {
        errors.push(`${context}: referenced script "${scriptMatch[1]}" does not exist.`);
      }
    }

    const shIdx = cmd.indexOf('|| sh -c "');
    if (shIdx !== -1) {
      if (!cmd.endsWith('"')) {
        errors.push(`${context}: cross-platform sh -c fallback must end with closing double-quote.`);
      } else {
        const inner = cmd.slice(shIdx + '|| sh -c "'.length, -1);
        if (inner.includes('"')) {
          errors.push(`${context}: nested double-quote inside sh -c "..." breaks Windows cmd.exe parsing (use \\042 in printf).`);
        }
        if (inner.includes('%') || inner.includes('!')) {
          errors.push(`${context}: unescaped "%" or "!" inside sh -c "..." triggers Windows cmd.exe expansion.`);
        }
      }
    }
  };

  for (const [hookName, spec] of Object.entries(cfg)) {
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
      errors.push(`${relLabel}["${hookName}"]: hook config must be an object.`);
      continue;
    }
    for (const [key, val] of Object.entries(spec)) {
      if (key === 'enabled') {
        if (typeof val !== 'boolean') {
          errors.push(`${relLabel}["${hookName}"].enabled must be a boolean.`);
        }
        continue;
      }
      if (FLAT_HOOK_EVENTS.has(key)) {
        if (!Array.isArray(val) || val.length === 0) {
          errors.push(`${relLabel}["${hookName}"].${key} must be a non-empty flat array of handlers.`);
        } else {
          val.forEach((h, idx) => checkHandler(h, `${relLabel}["${hookName}"].${key}[${idx}]`));
        }
      } else if (GROUPED_HOOK_EVENTS.has(key)) {
        if (!Array.isArray(val) || val.length === 0) {
          errors.push(`${relLabel}["${hookName}"].${key} must be a non-empty grouped matcher array.`);
        } else {
          val.forEach((group, gIdx) => {
            const gCtx = `${relLabel}["${hookName}"].${key}[${gIdx}]`;
            if (!group || typeof group !== 'object' || typeof group.matcher !== 'string') {
              errors.push(`${gCtx}: missing string "matcher".`);
            }
            if (!Array.isArray(group?.hooks) || group.hooks.length === 0) {
              errors.push(`${gCtx}: missing non-empty "hooks" array.`);
            } else {
              group.hooks.forEach((h, hIdx) => checkHandler(h, `${gCtx}.hooks[${hIdx}]`));
            }
          });
        }
      } else {
        errors.push(`${relLabel}["${hookName}"]: unknown hook event key "${key}".`);
      }
    }
  }

  return { errors, handlerCount };
}

function extractRelativeMarkdownLinks(markdown) {
  // Strip fenced code blocks and inline code spans before scanning links
  const withoutFences = markdown.replace(/^```[\s\S]*?^```[ \t]*$/gm, '');
  const withoutInlineCode = withoutFences.replace(/`[^`\n]*`/g, '');
  const links = [];
  const linkRe = /!?\[[^\]]*\]\(([^)]+)\)/g;

  let match;
  while ((match = linkRe.exec(withoutInlineCode)) !== null) {
    let rawTarget = match[1].trim();
    if (!rawTarget) continue;

    // Strip optional angle brackets <path> and optional title
    if (rawTarget.startsWith('<') && rawTarget.includes('>')) {
      rawTarget = rawTarget.slice(1, rawTarget.indexOf('>'));
    } else {
      rawTarget = rawTarget.split(/\s+/)[0];
    }

    if (
      rawTarget.startsWith('#') ||
      /^(?:https?:|mailto:|file:|customization:)/i.test(rawTarget)
    ) {
      continue;
    }

    links.push(rawTarget);
  }

  return links;
}

function runSuite(rootDir) {
  const passes = [];
  const failures = [];

  const pass = (name, detail) => passes.push({ name, detail });
  const fail = (name, detail) => failures.push({ name, detail });

  const pluginDir = path.join(rootDir, 'plugins', 'bluej');
  const manifestPath = path.join(pluginDir, 'plugin.json');
  const workspacePluginsPath = path.join(rootDir, '.agents', 'plugins.json');

  // 1. Plugin Manifest Schema
  if (!fs.existsSync(manifestPath)) {
    fail('plugin-manifest', 'Missing plugins/bluej/plugin.json.');
  } else {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const manifestErrors = [];

      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
        manifestErrors.push('plugin.json root must be a JSON object.');
      } else {
        for (const key of Object.keys(manifest)) {
          if (!ALLOWED_PLUGIN_MANIFEST_KEYS.has(key)) {
            manifestErrors.push(`Unknown top-level field "${key}" (silently dropped by Antigravity loader).`);
          }
        }
        if (typeof manifest.name !== 'string' || !KEBAB_CASE_RE.test(manifest.name)) {
          manifestErrors.push('Field "name" must be a lowercase kebab-case string.');
        } else if (manifest.name !== path.basename(pluginDir)) {
          manifestErrors.push(`Field "name" ("${manifest.name}") must match plugin directory name ("${path.basename(pluginDir)}").`);
        }
        if (typeof manifest.description !== 'string' || manifest.description.trim().length < 20) {
          manifestErrors.push('Field "description" must be a non-empty string (>= 20 chars).');
        }
        if (manifest.version !== undefined && (typeof manifest.version !== 'string' || !SEMVER_RE.test(manifest.version))) {
          manifestErrors.push(`Field "version" ("${manifest.version}") must be valid SemVer.`);
        }
        if (manifest.displayName !== undefined && (typeof manifest.displayName !== 'string' || !manifest.displayName.trim())) {
          manifestErrors.push('Field "displayName" must be a non-empty string.');
        }
        if (manifest.disabled !== undefined && typeof manifest.disabled !== 'boolean') {
          manifestErrors.push('Field "disabled" must be a boolean.');
        }
        if (manifest.suggestedPrompts !== undefined) {
          if (
            !Array.isArray(manifest.suggestedPrompts) ||
            manifest.suggestedPrompts.length < 1 ||
            manifest.suggestedPrompts.length > 3 ||
            manifest.suggestedPrompts.some((p) => typeof p !== 'string' || !p.trim())
          ) {
            manifestErrors.push('Field "suggestedPrompts" must be an array of 1 to 3 non-empty strings.');
          }
        }
        if (manifest.logo !== undefined) {
          if (typeof manifest.logo !== 'string' || manifest.logo.startsWith('/') || /^https?:/i.test(manifest.logo)) {
            manifestErrors.push('Field "logo" must be a plugin-relative file path.');
          } else {
            const logoExt = path.extname(manifest.logo).toLowerCase();
            if (!ALLOWED_LOGO_EXTS.has(logoExt)) {
              manifestErrors.push(`Field "logo" has unsupported extension "${logoExt}".`);
            }
            const resolvedLogo = path.resolve(pluginDir, manifest.logo);
            const relLogo = path.relative(pluginDir, resolvedLogo);
            if (relLogo.startsWith('..') || !fs.existsSync(resolvedLogo)) {
              manifestErrors.push(`Field "logo" target "${manifest.logo}" does not exist inside plugins/bluej/.`);
            }
          }
        }
      }

      if (manifestErrors.length > 0) {
        fail('plugin-manifest', manifestErrors.join(' '));
      } else {
        pass('plugin-manifest', `plugins/bluej/plugin.json valid (name="${manifest.name}", version="${manifest.version ?? 'unset'}").`);
      }
    } catch (err) {
      fail('plugin-manifest', `Invalid JSON in plugins/bluej/plugin.json: ${err.message}`);
    }
  }

  // 2. Workspace Dogfood Registration (.agents/plugins.json)
  if (!fs.existsSync(workspacePluginsPath)) {
    fail('workspace-registration', 'Missing .agents/plugins.json.');
  } else {
    try {
      const cfg = JSON.parse(fs.readFileSync(workspacePluginsPath, 'utf8'));
      const entries = Array.isArray(cfg.entries) ? cfg.entries : [];
      const regErrors = [];

      if (entries.length === 0) {
        regErrors.push('.agents/plugins.json must declare at least one entry in "entries".');
      }
      let registersBluej = false;
      for (const entry of entries) {
        if (!entry || typeof entry.path !== 'string' || !entry.path.trim()) {
          regErrors.push('Each entry in .agents/plugins.json must have a non-empty string "path".');
          continue;
        }
        if (path.isAbsolute(entry.path) || /^[A-Za-z]:[\\/]/.test(entry.path)) {
          regErrors.push(`Entry path "${entry.path}" must be workspace-relative, not absolute.`);
          continue;
        }
        const resolvedEntry = path.resolve(rootDir, entry.path);
        if (fs.existsSync(path.join(resolvedEntry, 'bluej', 'plugin.json'))) {
          registersBluej = true;
        }
      }
      if (!registersBluej) {
        regErrors.push('.agents/plugins.json does not register a relative directory containing bluej/plugin.json.');
      }

      if (regErrors.length > 0) {
        fail('workspace-registration', regErrors.join(' '));
      } else {
        pass('workspace-registration', '.agents/plugins.json registers plugins/bluej via relative path.');
      }
    } catch (err) {
      fail('workspace-registration', `Invalid JSON in .agents/plugins.json: ${err.message}`);
    }
  }

  // 3. Context Budgets & Rules Format
  const rootAgentsPath = path.join(rootDir, 'AGENTS.md');
  if (fs.existsSync(rootAgentsPath)) {
    const raw = fs.readFileSync(rootAgentsPath, 'utf8');
    const bytes = Buffer.byteLength(raw, 'utf8');
    const lines = raw.replace(/\r?\n$/, '').split(/\r?\n/).length;
    if (bytes > BUDGETS.rootAgentsBytes || lines > BUDGETS.rootAgentsLines) {
      fail('root-agents-budget', `AGENTS.md is ${bytes} bytes / ${lines} lines (limit: <= ${BUDGETS.rootAgentsBytes} bytes and <= ${BUDGETS.rootAgentsLines} lines).`);
    } else {
      pass('root-agents-budget', `AGENTS.md within budget (${bytes}/${BUDGETS.rootAgentsBytes} bytes, ${lines}/${BUDGETS.rootAgentsLines} lines).`);
    }
  }

  const pluginRulesPath = path.join(pluginDir, 'rules', 'AGENTS.md');
  if (!fs.existsSync(pluginRulesPath)) {
    fail('plugin-rules', 'Missing plugins/bluej/rules/AGENTS.md.');
  } else {
    const raw = fs.readFileSync(pluginRulesPath, 'utf8');
    const bytes = Buffer.byteLength(raw, 'utf8');
    const ruleErrors = [];
    if (bytes === 0) {
      ruleErrors.push('plugins/bluej/rules/AGENTS.md is empty.');
    }
    if (bytes > BUDGETS.pluginRulesBytes) {
      ruleErrors.push(`plugins/bluej/rules/AGENTS.md is ${bytes} bytes (limit: <= ${BUDGETS.pluginRulesBytes} bytes).`);
    }
    if (raw.replace(/\r\n/g, '\n').startsWith('---\n')) {
      ruleErrors.push('plugins/bluej/rules/AGENTS.md must not include YAML frontmatter.');
    }
    if (ruleErrors.length > 0) {
      fail('plugin-rules', ruleErrors.join(' '));
    } else {
      pass('plugin-rules', `plugins/bluej/rules/AGENTS.md valid (${bytes}/${BUDGETS.pluginRulesBytes} bytes, no frontmatter).`);
    }
  }

  const statusPath = path.join(rootDir, 'docs', 'STATUS.md');
  if (fs.existsSync(statusPath)) {
    const raw = fs.readFileSync(statusPath, 'utf8');
    const lines = raw.replace(/\r?\n$/, '').split(/\r?\n/).length;
    if (lines > BUDGETS.statusLines) {
      fail('status-budget', `docs/STATUS.md has ${lines} lines (limit: <= ${BUDGETS.statusLines}).`);
    } else {
      pass('status-budget', `docs/STATUS.md within line cap (${lines}/${BUDGETS.statusLines} lines).`);
    }
  }

  // 4. Skills Inventory, Frontmatter, Naming & Budgets
  const skillsDir = path.join(pluginDir, 'skills');
  if (!fs.existsSync(skillsDir)) {
    fail('skills-inventory', 'Missing plugins/bluej/skills/ directory.');
  } else {
    const skillDirs = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    const missingCore = REQUIRED_CORE_SKILLS.filter((name) => !skillDirs.includes(name));
    if (missingCore.length > 0) {
      fail('skills-inventory', `Missing required core skill(s): ${missingCore.join(', ')}.`);
    } else {
      pass('skills-inventory', `All ${REQUIRED_CORE_SKILLS.length} required core skills present (${skillDirs.length} total).`);
    }

    const requiredMemoryKitAssets = [
      'templates/STATE.md',
      'templates/PRINCIPLES.md',
      'templates/DECISIONS.md',
      'templates/LOG.md',
      'templates/AGENTS-coldstart.md',
      'scripts/init-memory.mjs',
      'scripts/check-memory.mjs',
    ];
    const memoryKitDir = path.join(skillsDir, 'memory-kit');
    const missingMemoryAssets = requiredMemoryKitAssets.filter(
      (rel) => !fs.existsSync(path.join(memoryKitDir, rel)),
    );
    if (missingMemoryAssets.length > 0) {
      fail('memory-kit-assets', `Missing memory-kit asset(s): ${missingMemoryAssets.join(', ')}.`);
    } else {
      pass('memory-kit-assets', `All ${requiredMemoryKitAssets.length} memory-kit templates and scripts present.`);
    }

    const browserCdpScript = path.join(skillsDir, 'browser-verify', 'scripts', 'cdp-smoke.mjs');
    if (!fs.existsSync(browserCdpScript)) {
      fail('browser-verify-assets', 'Missing plugins/bluej/skills/browser-verify/scripts/cdp-smoke.mjs.');
    } else {
      pass('browser-verify-assets', 'Dual-channel browser-verify zero-dependency CDP fallback script present.');
    }

    const seenNames = new Set();
    const skillErrors = [];

    for (const dirName of skillDirs) {
      const skillFile = path.join(skillsDir, dirName, 'SKILL.md');
      const relSkill = `plugins/bluej/skills/${dirName}/SKILL.md`;

      if (!fs.existsSync(skillFile)) {
        skillErrors.push(`${relSkill}: missing SKILL.md.`);
        continue;
      }

      const raw = fs.readFileSync(skillFile, 'utf8');
      const bytes = Buffer.byteLength(raw, 'utf8');
      if (bytes > BUDGETS.skillBytes) {
        skillErrors.push(`${relSkill}: ${bytes} bytes exceeds progressive-disclosure cap (${BUDGETS.skillBytes} bytes).`);
      }

      const parsed = parseFrontmatter(raw);
      if (parsed.error) {
        skillErrors.push(`${relSkill}: ${parsed.error}`);
        continue;
      }

      const { name, description } = parsed.fields;
      if (!name) {
        skillErrors.push(`${relSkill}: missing required frontmatter field "name".`);
      } else {
        if (!KEBAB_CASE_RE.test(name)) {
          skillErrors.push(`${relSkill}: skill name "${name}" must be lowercase kebab-case.`);
        }
        if (name !== dirName) {
          skillErrors.push(`${relSkill}: frontmatter name "${name}" does not match directory "${dirName}".`);
        }
        if (seenNames.has(name)) {
          skillErrors.push(`${relSkill}: duplicate skill name "${name}".`);
        }
        seenNames.add(name);
      }

      if (!description) {
        skillErrors.push(`${relSkill}: missing required frontmatter field "description".`);
      } else if (
        description.length < BUDGETS.minDescriptionChars ||
        description.length > BUDGETS.maxDescriptionChars
      ) {
        skillErrors.push(
          `${relSkill}: description length ${description.length} outside allowed range (${BUDGETS.minDescriptionChars}-${BUDGETS.maxDescriptionChars} chars).`,
        );
      }

      if (!parsed.body || !/^#\s+\S+/m.test(parsed.body)) {
        skillErrors.push(`${relSkill}: body must include a top-level "# Heading" and instructions.`);
      }
    }

    if (skillErrors.length > 0) {
      fail('skills-frontmatter', skillErrors.join('\n    '));
    } else {
      pass('skills-frontmatter', `Validated ${skillDirs.length} SKILL.md files (frontmatter, naming, budgets, headings).`);
    }
  }

  // 5. Shared Reference & Markdown Link Integrity inside plugins/bluej/
  const antiRatPath = path.join(pluginDir, 'references', 'anti-rationalization.md');
  if (!fs.existsSync(antiRatPath) || fs.readFileSync(antiRatPath, 'utf8').trim().length < 200) {
    fail('shared-references', 'Missing or incomplete plugins/bluej/references/anti-rationalization.md.');
  } else {
    pass('shared-references', 'plugins/bluej/references/anti-rationalization.md present and populated.');
  }

  const pluginFiles = walkFiles(pluginDir);
  const pluginMdFiles = pluginFiles.filter((f) => f.endsWith('.md'));
  const brokenLinks = [];
  let checkedLinks = 0;

  for (const mdFile of pluginMdFiles) {
    const relMd = toPosix(path.relative(rootDir, mdFile));
    const text = fs.readFileSync(mdFile, 'utf8');
    const links = extractRelativeMarkdownLinks(text);

    for (const target of links) {
      checkedLinks += 1;
      const targetPathOnly = target.split('#')[0];
      if (!targetPathOnly) continue;

      if (targetPathOnly.startsWith('/') || targetPathOnly.includes('\\')) {
        brokenLinks.push(`${relMd}: link "${target}" must use POSIX relative paths.`);
        continue;
      }

      const resolved = path.resolve(path.dirname(mdFile), targetPathOnly);
      const relToPlugin = path.relative(pluginDir, resolved);
      if (relToPlugin.startsWith('..') || path.isAbsolute(relToPlugin)) {
        brokenLinks.push(`${relMd}: link "${target}" escapes plugins/bluej/ boundary.`);
        continue;
      }

      if (!fs.existsSync(resolved)) {
        brokenLinks.push(`${relMd}: broken relative link "${target}".`);
      }
    }
  }

  if (brokenLinks.length > 0) {
    fail('markdown-links', brokenLinks.join('\n    '));
  } else {
    pass('markdown-links', `All ${checkedLinks} relative markdown link(s) across ${pluginMdFiles.length} plugin docs resolve cleanly.`);
  }

  // 5b. Lifecycle Hooks Schema & Cross-Platform Polyglot Safety (plugins/bluej/hooks.json)
  const pluginHooksPath = path.join(pluginDir, 'hooks.json');
  if (!fs.existsSync(pluginHooksPath)) {
    fail('hooks-schema', 'Missing plugins/bluej/hooks.json at plugin root.');
  } else {
    const { errors, handlerCount } = validateHooksManifest(
      pluginHooksPath,
      pluginDir,
      'plugins/bluej/hooks.json',
    );
    if (errors.length > 0) {
      fail('hooks-schema', errors.join('\n    '));
    } else {
      pass(
        'hooks-schema',
        `plugins/bluej/hooks.json valid (${handlerCount} cross-platform handler(s), cmd.exe & sh -c safe).`,
      );
    }
  }

  // 5c. Least-Privilege Subagents Schema (plugins/bluej/agents/*.md)
  const agentsDir = path.join(pluginDir, 'agents');
  if (!fs.existsSync(agentsDir)) {
    fail('subagents-schema', 'Missing plugins/bluej/agents/ directory.');
  } else {
    const agentFiles = fs
      .readdirSync(agentsDir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.md'))
      .map((d) => d.name)
      .sort();

    const agentErrors = [];
    const foundAgentNames = new Set();

    for (const fileName of agentFiles) {
      const stem = fileName.slice(0, -3);
      const relAgent = `plugins/bluej/agents/${fileName}`;
      const raw = fs.readFileSync(path.join(agentsDir, fileName), 'utf8');
      const parsed = parseFrontmatter(raw);
      if (parsed.error) {
        agentErrors.push(`${relAgent}: ${parsed.error}`);
        continue;
      }

      const { name, description, subagent, mainAgent, tools } = parsed.fields;
      if (!name || !KEBAB_CASE_RE.test(name)) {
        agentErrors.push(`${relAgent}: missing or non-kebab-case "name".`);
      } else {
        if (name !== stem) {
          agentErrors.push(`${relAgent}: frontmatter name "${name}" must match file name "${stem}".`);
        }
        if (BUILTIN_SUBAGENT_NAMES.has(name)) {
          agentErrors.push(`${relAgent}: name "${name}" collides with built-in Antigravity subagent.`);
        }
        foundAgentNames.add(name);
      }

      if (!description || description.length < 20) {
        agentErrors.push(`${relAgent}: description must be at least 20 chars.`);
      }
      if (subagent !== 'true' || mainAgent !== 'false') {
        agentErrors.push(`${relAgent}: must declare "subagent: true" and "mainAgent: false".`);
      }

      const toolList = parseInlineList(tools);
      if (!toolList || toolList.length === 0) {
        agentErrors.push(`${relAgent}: must declare an explicit non-empty "tools: [...]" allowlist.`);
      } else if (stem.includes('readonly') || stem.includes('reviewer')) {
        const forbidden = toolList.filter((t) => WRITE_OR_EXEC_TOOLS.has(t));
        if (forbidden.length > 0) {
          agentErrors.push(
            `${relAgent}: read-only/reviewer subagent must not grant write/exec tool(s): ${forbidden.join(', ')}.`,
          );
        }
      } else if (stem.includes('playtester')) {
        const forbidden = toolList.filter((t) => FILE_MUTATION_TOOLS.has(t));
        if (forbidden.length > 0) {
          agentErrors.push(
            `${relAgent}: playtester subagent must not grant source-mutation tool(s): ${forbidden.join(', ')}.`,
          );
        }
      }
    }

    const missingAgents = REQUIRED_CORE_SUBAGENTS.filter((a) => !foundAgentNames.has(a));
    if (missingAgents.length > 0) {
      agentErrors.push(`Missing required least-privilege subagent(s): ${missingAgents.join(', ')}.`);
    }

    if (agentErrors.length > 0) {
      fail('subagents-schema', agentErrors.join('\n    '));
    } else {
      pass(
        'subagents-schema',
        `Validated ${agentFiles.length} least-privilege subagent(s) with explicit tool allowlists.`,
      );
    }
  }

  // 5d. Enterprise Multi-Tenant Overlay Sample Integrity (when present)
  const overlayDir = path.join(rootDir, 'examples', 'enterprise-overlay');
  const overlayFiles = fs.existsSync(overlayDir) ? walkFiles(overlayDir) : [];
  if (fs.existsSync(overlayDir)) {
    const overlayErrors = [];
    const acmeDir = path.join(overlayDir, 'plugins', 'acme-guardrails');
    const acmeHooks = path.join(acmeDir, 'hooks.json');
    const acmeManifest = path.join(acmeDir, 'plugin.json');
    const acmePolicy = path.join(acmeDir, 'policy.json');

    for (const reqFile of [
      path.join(overlayDir, 'org', '.agents', 'plugins.json'),
      path.join(overlayDir, 'tenants', 'payments-service', '.agents', 'plugins.json'),
      path.join(overlayDir, 'tenants', 'marketing-site', '.agents', 'plugins.json'),
      acmeManifest,
      acmePolicy,
      acmeHooks,
    ]) {
      if (!fs.existsSync(reqFile)) {
        overlayErrors.push(`Missing overlay file: ${toPosix(path.relative(rootDir, reqFile))}.`);
      }
    }

    if (fs.existsSync(acmeHooks)) {
      const hookCheck = validateHooksManifest(
        acmeHooks,
        acmeDir,
        'examples/enterprise-overlay/plugins/acme-guardrails/hooks.json',
      );
      overlayErrors.push(...hookCheck.errors);
    }

    if (overlayErrors.length > 0) {
      fail('enterprise-overlay', overlayErrors.join('\n    '));
    } else {
      pass(
        'enterprise-overlay',
        'examples/enterprise-overlay/ 3-layer configs, policy.json, and cross-platform hooks.json valid.',
      );
    }
  }

  // 6. Cross-Platform Hygiene, Plugin Isolation & English-Only (ADR-007)
  const evalsDir = path.join(rootDir, 'evals');
  const auditedFiles = [...pluginFiles, ...walkFiles(evalsDir), ...overlayFiles];

  const forbiddenScripts = [];
  const crlfFiles = [];
  const absPathHits = [];
  const leakHits = [];
  const nonEnglishHits = [];

  for (const fullPath of auditedFiles) {
    const rel = toPosix(path.relative(rootDir, fullPath));
    const ext = path.extname(fullPath).toLowerCase();

    if (FORBIDDEN_SCRIPT_EXTS.has(ext)) {
      forbiddenScripts.push(rel);
    }
    if (BINARY_EXTS.has(ext)) continue;

    const raw = fs.readFileSync(fullPath);
    if (raw.includes(0)) continue;
    const text = raw.toString('utf8');

    if (text.includes('\r\n')) {
      crlfFiles.push(rel);
    }

    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('eval-ignore')) return;

      for (const { label, regex } of ABS_PATH_PATTERNS) {
        regex.lastIndex = 0;
        if (regex.test(line)) {
          absPathHits.push(`${rel}:${idx + 1} (${label})`);
        }
      }

      if (CJK_RE.test(line)) {
        nonEnglishHits.push(`${rel}:${idx + 1} (contains CJK characters; plugins/bluej and evals must be English-only per ADR-007)`);
      }

      if (rel.startsWith('plugins/bluej/')) {
        for (const token of PLUGIN_LEAK_TOKENS) {
          if (line.includes(token)) {
            leakHits.push(`${rel}:${idx + 1} (contains repo-private reference "${token}")`);
          }
        }
      }
    });
  }

  if (forbiddenScripts.length > 0) {
    fail('cross-platform-scripts', `Platform-locked script(s) found (use Node.js ESM .mjs): ${forbiddenScripts.join(', ')}`);
  } else {
    pass('cross-platform-scripts', 'Zero platform-locked scripts (.sh/.bat/.cmd/.ps1) in plugins/bluej and evals.');
  }

  if (crlfFiles.length > 0) {
    fail('line-endings', `CRLF detected (must be LF): ${crlfFiles.join(', ')}`);
  } else {
    pass('line-endings', `All ${auditedFiles.length} audited plugin/eval files use LF line endings.`);
  }

  if (absPathHits.length > 0) {
    fail('relative-paths', absPathHits.join('\n    '));
  } else {
    pass('relative-paths', 'Zero hardcoded local absolute paths in plugins/bluej and evals.');
  }

  if (leakHits.length > 0) {
    fail('plugin-isolation', leakHits.join('\n    '));
  } else {
    pass('plugin-isolation', 'plugins/bluej/ is 100% isolated (zero repo-private leaks).');
  }

  if (nonEnglishHits.length > 0) {
    fail('english-only', nonEnglishHits.join('\n    '));
  } else {
    pass('english-only', 'plugins/bluej/ and evals/ satisfy ADR-007 English-only rule.');
  }

  return {
    root: rootDir,
    platform: process.platform,
    nodeVersion: process.version,
    passed: passes.length,
    failed: failures.length,
    passes,
    failures,
  };
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  const report = runSuite(options.rootDir);

  if (options.jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== BlueJ Structural Eval Suite ===');
    console.log(`Platform: ${report.platform} | Node: ${report.nodeVersion}`);
    console.log('\n[PASS]');
    for (const item of report.passes) {
      console.log(`  \u2713 [${item.name}] ${item.detail}`);
    }
    if (report.failures.length > 0) {
      console.log('\n[FAIL]');
      for (const item of report.failures) {
        console.log(`  \u2717 [${item.name}] ${item.detail}`);
      }
    }
    console.log(
      `\nResult: ${report.passed} passed, ${report.failed} failed (${report.failed === 0 ? 'ALL GREEN' : 'FAILED'}).`,
    );
  }

  process.exit(report.failed === 0 ? 0 : 1);
}

main();
