#!/usr/bin/env node
/**
 * BlueJ Memory-Kit Functional & Boundary Eval Suite (Zero Dependencies)
 *
 * Tests plugins/bluej/skills/memory-kit/scripts/init-memory.mjs and
 * check-memory.mjs across happy-path and failure-path temp fixtures.
 *
 * Usage:
 *   node --test evals/structural/memory-kit.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const INIT_SCRIPT = path.join(
  REPO_ROOT,
  'plugins',
  'bluej',
  'skills',
  'memory-kit',
  'scripts',
  'init-memory.mjs',
);
const CHECK_SCRIPT = path.join(
  REPO_ROOT,
  'plugins',
  'bluej',
  'skills',
  'memory-kit',
  'scripts',
  'check-memory.mjs',
);

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-memory-kit-'));
}

function runNodeScript(scriptPath, args = []) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
  });
}

test('happy path: init-memory scaffolds 4 layers and check-memory passes (including --json)', () => {
  const tmp = makeTempDir();
  try {
    const initRes = runNodeScript(INIT_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(initRes.status, 0, `init-memory failed: ${initRes.stderr}\n${initRes.stdout}`);

    const initReport = JSON.parse(initRes.stdout);
    assert.equal(initReport.created.length, 4);
    assert.equal(initReport.skipped.length, 0);

    for (const file of ['STATE.md', 'PRINCIPLES.md', 'DECISIONS.md', 'LOG.md']) {
      const target = path.join(tmp, 'memory', file);
      assert.ok(fs.existsSync(target), `Expected ${file} to exist`);
      const content = fs.readFileSync(target, 'utf8');
      assert.ok(!content.includes('\r\n'), `${file} must use LF line endings`);
    }

    const checkRes = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(checkRes.status, 0, `check-memory failed: ${checkRes.stderr}\n${checkRes.stdout}`);
    const checkReport = JSON.parse(checkRes.stdout);
    assert.equal(checkReport.failed, 0);
    assert.ok(checkReport.passed >= 5);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('M1: repeat init is non-destructive by default and --force overwrites cleanly', () => {
  const tmp = makeTempDir();
  try {
    assert.equal(runNodeScript(INIT_SCRIPT, ['--root', tmp]).status, 0);

    const statePath = path.join(tmp, 'memory', 'STATE.md');
    const customMarker = '# Custom Hot State\n- Active Task: Keep Me\n';
    fs.writeFileSync(statePath, customMarker, 'utf8');

    const repeatRes = runNodeScript(INIT_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(repeatRes.status, 0);
    const repeatReport = JSON.parse(repeatRes.stdout);
    assert.equal(repeatReport.created.length, 0);
    assert.equal(repeatReport.skipped.length, 4);
    assert.equal(fs.readFileSync(statePath, 'utf8'), customMarker);

    const forceRes = runNodeScript(INIT_SCRIPT, ['--root', tmp, '--force', '--json']);
    assert.equal(forceRes.status, 0);
    const forceReport = JSON.parse(forceRes.stdout);
    assert.equal(forceReport.overwritten.length, 4);
    assert.notEqual(fs.readFileSync(statePath, 'utf8'), customMarker);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('supports --dry-run, --with-agents, and custom relative --dir', () => {
  const tmp = makeTempDir();
  try {
    const dryRes = runNodeScript(INIT_SCRIPT, [
      '--root',
      tmp,
      '--dir',
      'custom/mem',
      '--with-agents',
      '--dry-run',
      '--json',
    ]);
    assert.equal(dryRes.status, 0);
    const dryReport = JSON.parse(dryRes.stdout);
    assert.equal(dryReport.dryRun, true);
    assert.equal(fs.existsSync(path.join(tmp, 'custom', 'mem')), false);
    assert.equal(fs.existsSync(path.join(tmp, 'AGENTS.md')), false);

    const realRes = runNodeScript(INIT_SCRIPT, [
      '--root',
      tmp,
      '--dir',
      'custom/mem',
      '--with-agents',
    ]);
    assert.equal(realRes.status, 0);
    assert.ok(fs.existsSync(path.join(tmp, 'custom', 'mem', 'STATE.md')));
    assert.ok(fs.existsSync(path.join(tmp, 'AGENTS.md')));

    const checkRes = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--dir', 'custom/mem']);
    assert.equal(checkRes.status, 0, checkRes.stdout + checkRes.stderr);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('M2: rejects directory traversal and absolute --dir paths with exit code 2', () => {
  const tmp = makeTempDir();
  try {
    const escapeInit = runNodeScript(INIT_SCRIPT, ['--root', tmp, '--dir', '../escape']);
    assert.equal(escapeInit.status, 2);

    const absTarget = path.join(tmp, 'abs-mem');
    const absInit = runNodeScript(INIT_SCRIPT, ['--root', tmp, '--dir', absTarget]);
    assert.equal(absInit.status, 2);
    assert.equal(fs.existsSync(absTarget), false);

    const escapeCheck = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--dir', '../escape']);
    assert.equal(escapeCheck.status, 2);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('M3: detects STATE.md line bloat above 120 lines and supports --max-state-lines override', () => {
  const tmp = makeTempDir();
  try {
    assert.equal(runNodeScript(INIT_SCRIPT, ['--root', tmp]).status, 0);

    const statePath = path.join(tmp, 'memory', 'STATE.md');
    const bloatedLines = [
      '# Project State Snapshot',
      '## Current Milestone',
      '## Next Priorities',
      ...Array.from({ length: 118 }, (_, i) => `- filler line ${i + 1}`),
    ];
    fs.writeFileSync(statePath, `${bloatedLines.join('\n')}\n`, 'utf8');

    const failRes = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(failRes.status, 1);
    const failReport = JSON.parse(failRes.stdout);
    assert.ok(failReport.failures.some((f) => f.name === 'state-line-budget'));

    const overrideRes = runNodeScript(CHECK_SCRIPT, [
      '--root',
      tmp,
      '--max-state-lines',
      '130',
    ]);
    assert.equal(overrideRes.status, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('M4: detects CRLF, hardcoded absolute paths, duplicate ADR IDs, missing layers, and bloated AGENTS.md', () => {
  const tmp = makeTempDir();
  try {
    assert.equal(runNodeScript(INIT_SCRIPT, ['--root', tmp, '--with-agents']).status, 0);

    // 1. Inject CRLF into LOG.md
    const logPath = path.join(tmp, 'memory', 'LOG.md');
    fs.writeFileSync(logPath, '# Session Log\r\n\r\n- Entry 1\r\n', 'utf8');

    // 2. Inject dynamically constructed local absolute path into PRINCIPLES.md
    const principlesPath = path.join(tmp, 'memory', 'PRINCIPLES.md');
    const fakeMacPath = '/' + 'Users' + '/alice/workspace/project';
    fs.appendFileSync(principlesPath, `\n- Bad reference: ${fakeMacPath}\n`, 'utf8');

    // 3. Inject duplicate ADR-001 headings into DECISIONS.md
    const decisionsPath = path.join(tmp, 'memory', 'DECISIONS.md');
    fs.appendFileSync(
      decisionsPath,
      '\n## ADR-001: First choice\n\n## ADR-001: Duplicate choice\n',
      'utf8',
    );

    // 4. Exceed AGENTS.md 6 KB context budget
    const agentsPath = path.join(tmp, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Bloated Agents\n' + 'x'.repeat(6500) + '\n', 'utf8');

    const checkRes = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(checkRes.status, 1);
    const report = JSON.parse(checkRes.stdout);
    const failedNames = new Set(report.failures.map((f) => f.name));

    assert.ok(failedNames.has('line-endings'), 'Should catch CRLF');
    assert.ok(failedNames.has('relative-paths'), 'Should catch local absolute path');
    assert.ok(failedNames.has('adr-uniqueness'), 'Should catch duplicate ADR IDs');
    assert.ok(failedNames.has('agents-budget'), 'Should catch AGENTS.md budget overflow');

    // 5. Also verify missing layer detection
    fs.unlinkSync(logPath);
    const missingRes = runNodeScript(CHECK_SCRIPT, ['--root', tmp, '--json']);
    assert.equal(missingRes.status, 1);
    const missingReport = JSON.parse(missingRes.stdout);
    assert.ok(missingReport.failures.some((f) => f.name === 'memory-layers'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
