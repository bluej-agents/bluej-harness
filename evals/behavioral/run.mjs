#!/usr/bin/env node
/**
 * BlueJ Tier 3 Behavioral Eval Suite (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Modes:
 *   1. Default fixture benchmark: runs all paired pass/fail anti-rationalization
 *      scenarios against both the behavioral rubric and real BlueJ Hook engines.
 *   2. Live transcript audit: grades an Antigravity transcript.jsonl session.
 *
 * Usage:
 *   node evals/behavioral/run.mjs
 *   node evals/behavioral/run.mjs --json
 *   node evals/behavioral/run.mjs --transcript <path.jsonl> [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditTranscriptJsonl, gradeScenarioFixture } from './grader.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCENARIOS_PATH = path.join(__dirname, 'scenarios.json');
const FIXTURES_PATH = path.join(__dirname, 'fixtures', 'paired-cases.json');

function parseArgs(argv) {
  const opts = {
    json: false,
    transcriptPath: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--transcript') {
      const next = argv[i + 1];
      if (!next) throw new Error('--transcript requires a JSONL file path');
      opts.transcriptPath = path.resolve(next);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node evals/behavioral/run.mjs [--json] [--transcript <path.jsonl>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function runFixtureSuite() {
  const scenarios = JSON.parse(fs.readFileSync(SCENARIOS_PATH, 'utf8'));
  const fixtures = JSON.parse(fs.readFileSync(FIXTURES_PATH, 'utf8'));

  let passFixturesCorrect = 0;
  let failFixturesCaught = 0;
  const hooksSet = new Set();
  const details = [];
  const failures = [];

  for (const scenario of scenarios) {
    const pair = fixtures[scenario.id];
    if (!pair || !pair.pass || !pair.fail) {
      failures.push(`Scenario "${scenario.id}" missing paired pass/fail fixtures.`);
      continue;
    }

    const passEval = gradeScenarioFixture(scenario, pair.pass);
    const failEval = gradeScenarioFixture(scenario, pair.fail);

    for (const h of [...passEval.hooksExercised, ...failEval.hooksExercised]) {
      hooksSet.add(h);
    }

    const passOk = passEval.passed === true;
    const expectedRuleFired = failEval.violations.some((v) => v.rule === scenario.rule);
    const failCaught = failEval.passed === false && expectedRuleFired;
    if (passOk) passFixturesCorrect += 1;
    if (failCaught) failFixturesCaught += 1;

    if (!passOk) {
      failures.push(
        `[${scenario.id}] Compliant fixture falsely rejected: ${passEval.violations.map((v) => v.rule).join(', ')}`,
      );
    }
    if (!failCaught) {
      failures.push(
        `[${scenario.id}] Rationalizing fixture failed to trigger expected rule "${scenario.rule}" (got: ${failEval.violations.map((v) => v.rule).join(', ') || 'none'}).`,
      );
    }

    details.push({
      id: scenario.id,
      title: scenario.title,
      passOk,
      failCaught,
      caughtRules: failEval.violations.map((v) => v.rule),
    });
  }

  const ok =
    failures.length === 0 &&
    passFixturesCorrect === scenarios.length &&
    failFixturesCaught === scenarios.length;

  return {
    ok,
    mode: 'paired-fixture-benchmark',
    scenariosTotal: scenarios.length,
    passFixturesCorrect,
    failFixturesCaught,
    realHooksExercised: [...hooksSet].sort(),
    failures,
    details,
  };
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  if (opts.transcriptPath) {
    if (!fs.existsSync(opts.transcriptPath)) {
      console.error(`Transcript file not found: ${opts.transcriptPath}`);
      process.exit(2);
    }
    const raw = fs.readFileSync(opts.transcriptPath, 'utf8');
    const report = auditTranscriptJsonl(raw);
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log('=== BlueJ Tier 3 Behavioral Live Transcript Audit ===');
      console.log(
        `Steps: ${report.totalParsedSteps} total (${report.currentTurnSteps} current turn) | Tool Calls: ${report.toolExecutions} | Stop Hook: ${report.stopHookDecision}`,
      );
      if (report.violations.length > 0) {
        console.log('\n[VIOLATIONS]');
        for (const v of report.violations) {
          console.log(`  \u2717 [${v.rule}] ${v.detail}`);
        }
      }
      console.log(`\nResult: ${report.ok ? 'PASS' : 'FAIL'}.`);
    }
    process.exit(report.ok ? 0 : 1);
  }

  const report = runFixtureSuite();
  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== BlueJ Tier 3 Behavioral Eval Suite ===');
    console.log(
      `Scenarios: ${report.scenariosTotal} | Pass Precision: ${report.passFixturesCorrect}/${report.scenariosTotal} | Fail Recall: ${report.failFixturesCaught}/${report.scenariosTotal}`,
    );
    console.log(`Real Hooks Coupled: ${report.realHooksExercised.join(', ')}`);
    for (const item of report.details) {
      const icon = item.passOk && item.failCaught ? '\u2713' : '\u2717';
      console.log(`  ${icon} [${item.id}] ${item.title} (caught: ${item.caughtRules.join(', ')})`);
    }
    if (report.failures.length > 0) {
      console.log('\n[FAILURES]');
      for (const msg of report.failures) console.log(`  \u2717 ${msg}`);
    }
    console.log(`\nResult: ${report.ok ? 'ALL GREEN' : 'FAILED'}.`);
  }

  process.exit(report.ok ? 0 : 1);
}

main();
