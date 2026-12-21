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
const ROUTING_RUN = path.join(__dirname, 'run.mjs');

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

test('Slice 2 (Routing): live plugins/bluej/ meets >=90% positive accuracy, 100% canonical, and 0% negative false triggers', () => {
  assert.equal(fs.existsSync(ROUTING_RUN), true, 'Missing evals/routing/run.mjs');
  const proc = spawnSync(process.execPath, [ROUTING_RUN, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(proc.status, 0, `Expected exit 0, got ${proc.status}: ${proc.stderr}\n${proc.stdout}`);
  const report = JSON.parse(proc.stdout);
  assert.equal(report.ok, true);
  assert.ok(report.totalCases >= 28, `Expected >= 28 routing cases, got ${report.totalCases}`);
  assert.ok(report.positiveAccuracy >= 0.9, `Positive accuracy ${report.positiveAccuracy} < 0.90`);
  assert.equal(report.canonicalAccuracy, 1, 'Canonical routing cases must be 100% accurate');
  assert.equal(report.negativeFalseTriggers, 0, 'Out-of-scope prompts must have 0 false triggers');
  assert.equal(report.descriptionQualityFailures.length, 0);
});

test('Slice 2 (Routing negative fixture): catches skill description collision drift', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-routing-neg-'));
  try {
    copyDirRecursive(path.join(REPO_ROOT, 'plugins'), path.join(tmpRoot, 'plugins'));
    const specSkill = fs.readFileSync(
      path.join(tmpRoot, 'plugins', 'bluej', 'skills', 'spec-forge', 'SKILL.md'),
      'utf8',
    );
    // Sabotage slice-planner by copying spec-forge description verbatim
    const sabotaged = specSkill.replace('name: spec-forge', 'name: slice-planner');
    fs.writeFileSync(
      path.join(tmpRoot, 'plugins', 'bluej', 'skills', 'slice-planner', 'SKILL.md'),
      sabotaged,
      'utf8',
    );

    const proc = spawnSync(process.execPath, [ROUTING_RUN, '--root', tmpRoot, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(proc.status, 1, 'Sabotaged skill description must fail routing eval');
    const report = JSON.parse(proc.stdout);
    assert.equal(report.ok, false);
    assert.ok(report.failedCases.length > 0, 'Must report failing/colliding routing cases');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Slice 2 (Routing LLM interface): supports --export-prompts and --score-responses', () => {
  const exp = spawnSync(process.execPath, [ROUTING_RUN, '--export-prompts'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(exp.status, 0, exp.stderr);
  const exported = JSON.parse(exp.stdout);
  assert.ok(Array.isArray(exported.skills) && exported.skills.length >= 6);
  assert.ok(Array.isArray(exported.cases) && exported.cases.length >= 28);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluej-routing-score-'));
  try {
    const perfectResponses = {};
    const badResponses = {};
    for (const c of exported.cases) {
      perfectResponses[c.id] = c.expected;
      badResponses[c.id] = 'none';
    }
    const okFile = path.join(tmpDir, 'perfect.json');
    const badFile = path.join(tmpDir, 'bad.json');
    fs.writeFileSync(okFile, JSON.stringify(perfectResponses), 'utf8');
    fs.writeFileSync(badFile, JSON.stringify(badResponses), 'utf8');

    const okRun = spawnSync(process.execPath, [ROUTING_RUN, '--score-responses', okFile, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(okRun.status, 0, okRun.stdout);
    assert.equal(JSON.parse(okRun.stdout).positiveAccuracy, 1);

    const badRun = spawnSync(process.execPath, [ROUTING_RUN, '--score-responses', badFile, '--json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    assert.equal(badRun.status, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
