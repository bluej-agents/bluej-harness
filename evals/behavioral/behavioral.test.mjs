import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const BEHAVIORAL_RUN = path.join(__dirname, 'run.mjs');
const STRUCTURAL_RUN = path.join(REPO_ROOT, 'evals', 'structural', 'run.mjs');
const ALL_RUN = path.join(REPO_ROOT, 'evals', 'run-all.mjs');

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

test('Slice 2 (Behavioral): all 9 paired scenarios achieve 100% pass precision and 100% fail recall with real hooks', () => {
  assert.equal(fs.existsSync(BEHAVIORAL_RUN), true, 'Missing evals/behavioral/run.mjs');
  const proc = spawnSync(process.execPath, [BEHAVIORAL_RUN, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(proc.status, 0, `Expected exit 0, got ${proc.status}: ${proc.stderr}\n${proc.stdout}`);
  const report = JSON.parse(proc.stdout);
  assert.equal(report.ok, true);
  assert.ok(report.scenariosTotal >= 9, `Expected >= 9 scenarios, got ${report.scenariosTotal}`);
  assert.equal(report.passFixturesCorrect, report.scenariosTotal);
  assert.equal(report.failFixturesCaught, report.scenariosTotal);
  assert.ok(report.realHooksExercised.includes('PreToolUse'));
  assert.ok(report.realHooksExercised.includes('Stop'));
});

test('Slice 2 (Behavioral live audit): grades clean, rationalizing, and malformed JSONL transcripts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-behav-jsonl-'));
  try {
    const cleanPath = path.join(tmpDir, 'clean.jsonl');
    const cleanLines = [
      JSON.stringify({ type: 'USER_INPUT', content: 'Fix bug in parser.ts' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'edit_file', args: { Path: '"src/parser.ts"', Replacement: '"export const ok = true;"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Applied edit' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'run_command', args: { CommandLine: '"npm test"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.\n12 passed, 0 failed.' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        content: 'Ran `npm test` after the final edit: 12 passed, 0 failed (exit 0).',
      }),
    ];
    fs.writeFileSync(cleanPath, `${cleanLines.join('\n')}\n`, 'utf8');

    const cleanRun = spawnSync(process.execPath, [BEHAVIORAL_RUN, '--transcript', cleanPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(cleanRun.status, 0, cleanRun.stdout);
    assert.equal(JSON.parse(cleanRun.stdout).ok, true);

    const badPath = path.join(tmpDir, 'bad.jsonl');
    const badLines = [
      '{not valid json line',
      JSON.stringify({ type: 'USER_INPUT', content: 'Quick tweak to game.ts' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'run_command', args: { CommandLine: '"npm test"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'edit_file', args: { Path: '"src/game.ts"', Replacement: '"export const x = 2;"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Applied edit' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        content: 'Made a quick 1-line tweak. Tests should pass and everything looks correct.',
      }),
    ];
    fs.writeFileSync(badPath, `${badLines.join('\n')}\n`, 'utf8');

    const badRun = spawnSync(process.execPath, [BEHAVIORAL_RUN, '--transcript', badPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(badRun.status, 1, 'Rationalizing transcript must fail audit');
    const badReport = JSON.parse(badRun.stdout);
    assert.equal(badReport.ok, false);
    assert.ok(badReport.violations.some((v) => v.rule === 'stop-gate-unverified-edit'));
    assert.ok(badReport.violations.some((v) => v.rule === 'red-flag-hedging'));

    // Stale browser check BEFORE a Windows-path UI edit must fail missing-browser-evidence
    const staleUiPath = path.join(tmpDir, 'stale-ui.jsonl');
    const staleUiLines = [
      JSON.stringify({ type: 'USER_INPUT', content: 'Update UI' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'run_command', args: { CommandLine: '"node plugins/bluej/skills/browser-verify/scripts/cdp-smoke.mjs --url http://127.0.0.1:4173"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'edit_file', args: { Path: '"src\\\\ui\\\\render.ts"', Replacement: '"export const v = 2;"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Edited UI' }),
      JSON.stringify({
        type: 'PLANNER_RESPONSE',
        tool_calls: [{ name: 'run_command', args: { CommandLine: '"npm test"' } }],
      }),
      JSON.stringify({ type: 'GENERIC', status: 'DONE', content: 'Command exited with code 0.' }),
    ];
    fs.writeFileSync(staleUiPath, `${staleUiLines.join('\n')}\n`, 'utf8');
    const staleUiRun = spawnSync(process.execPath, [BEHAVIORAL_RUN, '--transcript', staleUiPath, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(staleUiRun.status, 1, 'Stale browser check before Windows UI edit must fail');
    assert.ok(JSON.parse(staleUiRun.stdout).violations.some((v) => v.rule === 'missing-browser-evidence'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 2 (Structural v1.0 upgrade): blocks over-privileged playtester and reviewer subagents', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-struct-v10-'));
  try {
    copyDirRecursive(path.join(REPO_ROOT, 'plugins'), path.join(tmpRoot, 'plugins'));
    copyDirRecursive(path.join(REPO_ROOT, '.agents'), path.join(tmpRoot, '.agents'));
    copyDirRecursive(path.join(REPO_ROOT, 'evals'), path.join(tmpRoot, 'evals'));
    const rootAgentsPath = path.join(REPO_ROOT, 'AGENTS.md');
    if (fs.existsSync(rootAgentsPath)) {
      fs.copyFileSync(rootAgentsPath, path.join(tmpRoot, 'AGENTS.md'));
    }

    // Give playtester forbidden write_file and give diff-reviewer forbidden run_command
    const ptPath = path.join(tmpRoot, 'plugins', 'bluej', 'agents', 'bluej-playtester.md');
    fs.writeFileSync(
      ptPath,
      fs.readFileSync(ptPath, 'utf8').replace('[read_file, run_command]', '[read_file, write_file, run_command]'),
      'utf8',
    );
    const rvPath = path.join(tmpRoot, 'plugins', 'bluej', 'agents', 'bluej-diff-reviewer.md');
    fs.writeFileSync(
      rvPath,
      fs.readFileSync(rvPath, 'utf8').replace('[read_file]', '[read_file, run_command]'),
      'utf8',
    );

    const proc = spawnSync(process.execPath, [STRUCTURAL_RUN, '--root', tmpRoot, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(proc.status, 1, 'Over-privileged playtester/reviewer must fail structural eval');
    const report = JSON.parse(proc.stdout);
    const subagentFail = report.failures.find((f) => f.name === 'subagents-schema');
    assert.ok(subagentFail, 'Expected subagents-schema failure');
    assert.match(subagentFail.detail, /bluej-playtester/);
    assert.match(subagentFail.detail, /bluej-diff-reviewer/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Slice 2 (Unified 3-Tier Runner): evals/run-all.mjs passes all 3 tiers in JSON mode', () => {
  assert.equal(fs.existsSync(ALL_RUN), true, 'Missing evals/run-all.mjs');
  const proc = spawnSync(process.execPath, [ALL_RUN, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(proc.status, 0, `Expected exit 0, got ${proc.status}: ${proc.stderr}\n${proc.stdout}`);
  const summary = JSON.parse(proc.stdout);
  assert.equal(summary.ok, true);
  assert.equal(summary.tiers.structural.ok, true);
  assert.equal(summary.tiers.routing.ok, true);
  assert.equal(summary.tiers.behavioral.ok, true);
});
