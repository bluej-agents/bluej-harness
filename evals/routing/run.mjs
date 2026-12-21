#!/usr/bin/env node
/**
 * BlueJ Tier 2 Routing Eval Suite (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Usage:
 *   node evals/routing/run.mjs
 *   node evals/routing/run.mjs --json
 *   node evals/routing/run.mjs --root <dir>
 *   node evals/routing/run.mjs --export-prompts
 *   node evals/routing/run.mjs --score-responses <responses.json> [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateRoutingSuite, loadLiveSkills } from './scorer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..', '..');
const CASES_PATH = path.join(__dirname, 'cases.json');

function parseArgs(argv) {
  const opts = {
    rootDir: DEFAULT_ROOT,
    json: false,
    exportPrompts: false,
    scoreResponsesPath: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--root') {
      const next = argv[i + 1];
      if (!next) throw new Error('--root requires a directory path');
      opts.rootDir = path.resolve(next);
      i += 1;
    } else if (arg === '--export-prompts') {
      opts.exportPrompts = true;
    } else if (arg === '--score-responses') {
      const next = argv[i + 1];
      if (!next) throw new Error('--score-responses requires a JSON file path');
      opts.scoreResponsesPath = path.resolve(next);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node evals/routing/run.mjs [--json] [--root <dir>] [--export-prompts] [--score-responses <file.json>]',
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  const cases = JSON.parse(fs.readFileSync(CASES_PATH, 'utf8'));

  if (opts.exportPrompts) {
    const skills = loadLiveSkills(opts.rootDir).map((s) => ({
      name: s.name,
      description: s.description,
    }));
    console.log(JSON.stringify({ skills, cases }, null, 2));
    process.exit(0);
  }

  let externalResponses = null;
  if (opts.scoreResponsesPath) {
    externalResponses = JSON.parse(fs.readFileSync(opts.scoreResponsesPath, 'utf8'));
  }

  const report = evaluateRoutingSuite({
    rootDir: opts.rootDir,
    cases,
    externalResponses,
  });

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== BlueJ Tier 2 Routing Eval Suite ===');
    console.log(`Mode: ${report.mode} | Skills: ${report.skillsEvaluated.length}`);
    console.log(
      `Positive Top-1: ${report.positiveCorrect}/${report.positiveTotal} (${(report.positiveAccuracy * 100).toFixed(1)}%) | Canonical: ${report.canonicalCorrect}/${report.canonicalTotal} (${(report.canonicalAccuracy * 100).toFixed(1)}%) | Negative False Triggers: ${report.negativeFalseTriggers}/${report.negativeTotal}`,
    );
    if (report.descriptionQualityFailures.length > 0) {
      console.log('\n[DESCRIPTION / COLLISION FAILURES]');
      for (const msg of report.descriptionQualityFailures) {
        console.log(`  \u2717 ${msg}`);
      }
    }
    if (report.failedCases.length > 0) {
      console.log('\n[FAILED CASES]');
      for (const item of report.failedCases) {
        console.log(`  \u2717 [${item.id}] ${item.failureReason}`);
      }
    }
    console.log(`\nResult: ${report.ok ? 'ALL GREEN' : 'FAILED'}.`);
  }

  process.exit(report.ok ? 0 : 1);
}

main();
