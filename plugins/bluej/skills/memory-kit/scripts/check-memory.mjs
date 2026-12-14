#!/usr/bin/env node
/**
 * BlueJ Memory-Kit Hygiene & Anti-Bloat Auditor (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Enforces:
 *   1. All 4 memory layers exist (STATE.md, PRINCIPLES.md, DECISIONS.md, LOG.md)
 *   2. STATE.md line cap (default <= 120 lines) and non-empty structured headings
 *   3. AGENTS.md context budget (if present: <= 6 KB and <= 100 lines)
 *   4. DECISIONS.md ADR-NNN heading uniqueness (zero duplicate ADR IDs)
 *   5. LF line endings only (zero CRLF) across memory files & AGENTS.md
 *   6. Zero hardcoded local absolute paths across memory files & AGENTS.md
 *
 * Usage:
 *   node check-memory.mjs [--root <path>] [--dir <rel-path>] [--max-state-lines <n>] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_LAYERS = ['STATE.md', 'PRINCIPLES.md', 'DECISIONS.md', 'LOG.md'];
const DEFAULT_MAX_STATE_LINES = 120;
const MAX_AGENTS_BYTES = 6 * 1024;
const MAX_AGENTS_LINES = 100;

// Dynamically constructed regexes to avoid self-matching during path hygiene scans
const ABS_PATH_PATTERNS = [
  { label: 'macOS absolute user path', regex: new RegExp('/' + 'Users/[A-Za-z0-9._-]+', 'g') },
  { label: 'Linux absolute home path', regex: new RegExp('/' + 'home/[A-Za-z0-9._-]+', 'g') },
  { label: 'Windows drive path', regex: new RegExp('(?:^|[\\s"\'(`])([A-Za-z]:[\\\\/][^\\s"\'`)>]+)', 'g') },
];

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
    maxStateLines: DEFAULT_MAX_STATE_LINES,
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
    } else if (arg === '--max-state-lines') {
      const next = argv[i + 1];
      const parsed = Number.parseInt(next ?? '', 10);
      if (!Number.isInteger(parsed) || parsed < 10) {
        throw new Error('--max-state-lines must be an integer >= 10.');
      }
      options.maxStateLines = parsed;
      i += 1;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node check-memory.mjs [--root <path>] [--dir <rel-path>] [--max-state-lines <n>] [--json]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, result);
    } else if (entry.isFile()) {
      result.push(full);
    }
  }
  return result;
}

function runAudit(options, targetDirInfo) {
  const passes = [];
  const failures = [];

  const pass = (name, detail) => passes.push({ name, detail });
  const fail = (name, detail) => failures.push({ name, detail });

  // 1. Check all 4 memory layers exist
  const missingLayers = REQUIRED_LAYERS.filter(
    (file) => !fs.existsSync(path.join(targetDirInfo.resolvedTarget, file)),
  );
  if (missingLayers.length > 0) {
    fail(
      'memory-layers',
      `Missing required layer(s) in ${targetDirInfo.posixRel}/: ${missingLayers.join(', ')}.`,
    );
  } else {
    pass(
      'memory-layers',
      `All ${REQUIRED_LAYERS.length} memory layers present in ${targetDirInfo.posixRel}/.`,
    );
  }

  // 2. STATE.md line cap & non-empty heading check
  const statePath = path.join(targetDirInfo.resolvedTarget, 'STATE.md');
  if (fs.existsSync(statePath)) {
    const raw = fs.readFileSync(statePath, 'utf8');
    const normalized = raw.replace(/\r\n/g, '\n');
    const lines = normalized.replace(/\n$/, '').split('\n').length;
    const hasHeading = /^#\s+\S+/m.test(normalized);

    if (!hasHeading || normalized.trim().length < 20) {
      fail('state-structure', `${targetDirInfo.posixRel}/STATE.md must contain a top-level heading and active state content.`);
    } else {
      pass('state-structure', `${targetDirInfo.posixRel}/STATE.md structure valid.`);
    }

    if (lines > options.maxStateLines) {
      fail(
        'state-line-budget',
        `${targetDirInfo.posixRel}/STATE.md has ${lines} lines (limit: <= ${options.maxStateLines}). Archive completed items into LOG.md.`,
      );
    } else {
      pass(
        'state-line-budget',
        `${targetDirInfo.posixRel}/STATE.md within line budget (${lines}/${options.maxStateLines} lines).`,
      );
    }
  }

  // 3. Root AGENTS.md context budget (checked when present)
  const agentsPath = path.join(options.rootDir, 'AGENTS.md');
  if (fs.existsSync(agentsPath)) {
    const raw = fs.readFileSync(agentsPath, 'utf8');
    const bytes = Buffer.byteLength(raw, 'utf8');
    const lines = raw.replace(/\r?\n$/, '').split(/\r?\n/).length;
    if (bytes > MAX_AGENTS_BYTES || lines > MAX_AGENTS_LINES) {
      fail(
        'agents-budget',
        `AGENTS.md is ${bytes} bytes / ${lines} lines (limit: <= ${MAX_AGENTS_BYTES} bytes and <= ${MAX_AGENTS_LINES} lines).`,
      );
    } else {
      pass(
        'agents-budget',
        `AGENTS.md within budget (${bytes}/${MAX_AGENTS_BYTES} bytes, ${lines}/${MAX_AGENTS_LINES} lines).`,
      );
    }
  }

  // 4. DECISIONS.md ADR uniqueness
  const decisionsPath = path.join(targetDirInfo.resolvedTarget, 'DECISIONS.md');
  if (fs.existsSync(decisionsPath)) {
    const text = fs.readFileSync(decisionsPath, 'utf8').replace(/\r\n/g, '\n');
    const adrHeadingRe = /^#{2,3}\s+(?:<a\s+[^>]*><\/a>\s*)?(ADR-\d+)\b/gm;
    const counts = new Map();
    let match;
    while ((match = adrHeadingRe.exec(text)) !== null) {
      const id = match[1];
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const duplicates = [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([id, count]) => `${id} (x${count})`);

    if (duplicates.length > 0) {
      fail(
        'adr-uniqueness',
        `Duplicate ADR heading ID(s) in ${targetDirInfo.posixRel}/DECISIONS.md: ${duplicates.join(', ')}.`,
      );
    } else {
      pass(
        'adr-uniqueness',
        `${targetDirInfo.posixRel}/DECISIONS.md ADR headings unique (${counts.size} recorded).`,
      );
    }
  }

  // 5 & 6. Cross-platform hygiene: LF only + zero hardcoded local absolute paths
  const auditedFiles = [...walkFiles(targetDirInfo.resolvedTarget)];
  if (fs.existsSync(agentsPath)) {
    auditedFiles.push(agentsPath);
  }

  const crlfFiles = [];
  const absPathHits = [];

  for (const full of auditedFiles) {
    const rel = toPosix(path.relative(options.rootDir, full));
    const raw = fs.readFileSync(full);
    if (raw.includes(0)) continue;
    const text = raw.toString('utf8');

    if (text.includes('\r\n')) {
      crlfFiles.push(rel);
    }

    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      if (line.includes('memory-check-ignore')) return;
      for (const { label, regex } of ABS_PATH_PATTERNS) {
        regex.lastIndex = 0;
        if (regex.test(line)) {
          absPathHits.push(`${rel}:${idx + 1} (${label})`);
        }
      }
    });
  }

  if (crlfFiles.length > 0) {
    fail('line-endings', `CRLF line endings detected (must be LF): ${crlfFiles.join(', ')}`);
  } else {
    pass('line-endings', `All ${auditedFiles.length} audited memory file(s) use LF line endings.`);
  }

  if (absPathHits.length > 0) {
    fail('relative-paths', `Hardcoded local absolute path(s) detected: ${absPathHits.join('; ')}`);
  } else {
    pass('relative-paths', 'Zero hardcoded local absolute paths in audited memory files.');
  }

  return {
    root: options.rootDir,
    memoryDir: targetDirInfo.posixRel,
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
  let targetDirInfo;
  try {
    options = parseArgs(process.argv.slice(2));
    targetDirInfo = validateRelativeDir(options.rootDir, options.dir);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  const report = runAudit(options, targetDirInfo);

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== BlueJ Memory-Kit Hygiene Audit ===');
    console.log(`Target: ${report.memoryDir}/ | Platform: ${report.platform} | Node: ${report.nodeVersion}`);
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
