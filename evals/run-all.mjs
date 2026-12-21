#!/usr/bin/env node
/**
 * BlueJ Unified 3-Tier Eval Runner (Zero Dependencies, Cross-Platform Node.js ESM)
 *
 * Runs:
 *   Tier 1: evals/structural/run.mjs
 *   Tier 2: evals/routing/run.mjs
 *   Tier 3: evals/behavioral/run.mjs
 *
 * Usage:
 *   node evals/run-all.mjs [--json] [--root <dir>]
 */

import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  let json = false;
  let rootDir = DEFAULT_ROOT;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      json = true;
    } else if (arg === '--root') {
      const next = argv[i + 1];
      if (!next) throw new Error('--root requires a directory path');
      rootDir = path.resolve(next);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node evals/run-all.mjs [--json] [--root <dir>]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { json, rootDir };
}

function runTier(scriptRel, args) {
  const scriptPath = path.join(__dirname, scriptRel);
  const proc = spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
  });
  let parsed = null;
  try {
    parsed = JSON.parse(proc.stdout);
  } catch {
    parsed = { ok: false, rawStdout: proc.stdout, rawStderr: proc.stderr };
  }
  const ok = proc.status === 0 && (parsed.ok === true || parsed.failed === 0);
  return {
    ok,
    exitCode: proc.status,
    report: parsed,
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

  const structural = runTier('structural/run.mjs', ['--root', opts.rootDir, '--json']);
  const routing = runTier('routing/run.mjs', ['--root', opts.rootDir, '--json']);
  const behavioral = runTier('behavioral/run.mjs', ['--json']);

  const ok = structural.ok && routing.ok && behavioral.ok;
  const summary = {
    ok,
    root: opts.rootDir,
    platform: process.platform,
    nodeVersion: process.version,
    tiers: {
      structural: {
        ok: structural.ok,
        passed: structural.report.passed ?? 0,
        failed: structural.report.failed ?? 0,
      },
      routing: {
        ok: routing.ok,
        positiveAccuracy: routing.report.positiveAccuracy ?? 0,
        canonicalAccuracy: routing.report.canonicalAccuracy ?? 0,
        negativeFalseTriggers: routing.report.negativeFalseTriggers ?? 0,
      },
      behavioral: {
        ok: behavioral.ok,
        scenariosTotal: behavioral.report.scenariosTotal ?? 0,
        passFixturesCorrect: behavioral.report.passFixturesCorrect ?? 0,
        failFixturesCaught: behavioral.report.failFixturesCaught ?? 0,
      },
    },
  };

  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log('=== BlueJ 3-Tier Eval Scorecard ===');
    console.log(
      `  ${structural.ok ? '\u2713' : '\u2717'} Tier 1 [Structural]: ${summary.tiers.structural.passed} passed, ${summary.tiers.structural.failed} failed`,
    );
    console.log(
      `  ${routing.ok ? '\u2713' : '\u2717'} Tier 2 [Routing]:    ${(summary.tiers.routing.positiveAccuracy * 100).toFixed(1)}% Top-1 | ${(summary.tiers.routing.canonicalAccuracy * 100).toFixed(1)}% canonical | ${summary.tiers.routing.negativeFalseTriggers} false triggers`,
    );
    console.log(
      `  ${behavioral.ok ? '\u2713' : '\u2717'} Tier 3 [Behavioral]: ${summary.tiers.behavioral.passFixturesCorrect}/${summary.tiers.behavioral.scenariosTotal} pass precision | ${summary.tiers.behavioral.failFixturesCaught}/${summary.tiers.behavioral.scenariosTotal} fail recall`,
    );
    console.log(`\nOverall 3-Tier Eval: ${ok ? 'ALL GREEN' : 'FAILED'}.`);
  }

  process.exit(ok ? 0 : 1);
}

main();
