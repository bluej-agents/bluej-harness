#!/usr/bin/env node
/**
 * BlueJ Memory-Kit Initializer (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Scaffolds the 4-layer repository memory structure:
 *   - <dir>/STATE.md       (Hot working memory, <= 120 lines)
 *   - <dir>/PRINCIPLES.md  (Immutable principles, append-only)
 *   - <dir>/DECISIONS.md   (Numbered ADR log with rejected alternatives)
 *   - <dir>/LOG.md         (Episodic archive & debugging journal)
 * Optional:
 *   - AGENTS.md            (Lean cold-start boot protocol snippet via --with-agents)
 *
 * Usage:
 *   node init-memory.mjs [--root <path>] [--dir <rel-path>] [--with-agents] [--force] [--dry-run] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATES_DIR = path.resolve(__dirname, '..', 'templates');

const MEMORY_LAYERS = ['STATE.md', 'PRINCIPLES.md', 'DECISIONS.md', 'LOG.md'];

function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

function validateRelativeDir(rootDir, rawDir) {
  if (typeof rawDir !== 'string' || !rawDir.trim()) {
    throw new Error('--dir must be a non-empty relative path.');
  }
  const trimmed = rawDir.trim();
  if (path.isAbsolute(trimmed) || trimmed.startsWith('/') || trimmed.startsWith('\\') || /^[A-Za-z]:[\\/]/.test(trimmed)) {
    throw new Error(`--dir ("${rawDir}") must be a repository-relative path, not an absolute path.`);
  }

  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, trimmed);
  const rel = path.relative(resolvedRoot, resolvedTarget);

  if (!rel || rel === '.' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`--dir ("${rawDir}") must stay inside --root without parent traversal.`);
  }

  return {
    resolvedTarget,
    posixRel: toPosix(rel),
  };
}

function parseArgs(argv) {
  const options = {
    rootDir: process.cwd(),
    dir: 'memory',
    withAgents: false,
    force: false,
    dryRun: false,
    json: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root') {
      const next = argv[i + 1];
      if (!next) throw new Error('--root requires a directory path argument.');
      options.rootDir = path.resolve(next);
      i += 1;
    } else if (arg === '--dir') {
      const next = argv[i + 1];
      if (!next) throw new Error('--dir requires a relative directory path argument.');
      options.dir = next;
      i += 1;
    } else if (arg === '--with-agents') {
      options.withAgents = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node init-memory.mjs [--root <path>] [--dir <rel-path>] [--with-agents] [--force] [--dry-run] [--json]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function renderTemplate(templateName, replacements) {
  const templatePath = path.join(TEMPLATES_DIR, templateName);
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Missing bundled template: ${templateName}`);
  }
  let content = fs.readFileSync(templatePath, 'utf8').replace(/\r\n/g, '\n');
  for (const [token, value] of Object.entries(replacements)) {
    content = content.split(token).join(value);
  }
  return content;
}

function writeTargetFile(targetPath, content, { force, dryRun }, report, relPath) {
  const exists = fs.existsSync(targetPath);
  if (exists && !force) {
    report.skipped.push(relPath);
    return;
  }

  if (!dryRun) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, content, 'utf8');
  }

  if (exists) {
    report.overwritten.push(relPath);
  } else {
    report.created.push(relPath);
  }
}

function main() {
  let options;
  let targetDirInfo;
  try {
    options = parseArgs(process.argv.slice(2));
    targetDirInfo = validateRelativeDir(options.rootDir, options.dir);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  const today = new Date().toISOString().slice(0, 10);
  const replacements = {
    'YYYY-MM-DD': today,
    '{{MEMORY_DIR}}': targetDirInfo.posixRel,
  };

  const report = {
    root: options.rootDir,
    memoryDir: targetDirInfo.posixRel,
    dryRun: options.dryRun,
    force: options.force,
    created: [],
    overwritten: [],
    skipped: [],
  };

  for (const file of MEMORY_LAYERS) {
    const content = renderTemplate(file, replacements);
    const targetPath = path.join(targetDirInfo.resolvedTarget, file);
    const relPath = `${targetDirInfo.posixRel}/${file}`;
    writeTargetFile(targetPath, content, options, report, relPath);
  }

  if (options.withAgents) {
    const agentsContent = renderTemplate('AGENTS-coldstart.md', replacements);
    const agentsTarget = path.join(options.rootDir, 'AGENTS.md');
    writeTargetFile(agentsTarget, agentsContent, options, report, 'AGENTS.md');
  }

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const modeLabel = options.dryRun ? ' (DRY RUN)' : '';
    console.log(`=== BlueJ Memory-Kit Initializer${modeLabel} ===`);
    console.log(`Target: ${targetDirInfo.posixRel}/`);
    for (const f of report.created) console.log(`  + created     ${f}`);
    for (const f of report.overwritten) console.log(`  ~ overwritten ${f}`);
    for (const f of report.skipped) console.log(`  - skipped     ${f} (already exists)`);
    console.log(
      `\nSummary: ${report.created.length} created, ${report.overwritten.length} overwritten, ${report.skipped.length} skipped.`,
    );
  }
}

main();
