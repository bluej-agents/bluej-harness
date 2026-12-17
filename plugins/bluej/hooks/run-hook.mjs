#!/usr/bin/env node
/**
 * BlueJ Cross-Platform Hook Runner (Node.js ESM, Zero Dependencies)
 * Reads Antigravity camelCase JSON payload on stdin, dispatches to pure
 * evaluators, prints camelCase JSON on stdout, and always exits 0.
 *
 * Usage:
 *   node hooks/run-hook.mjs session-start
 *   node hooks/run-hook.mjs pre-tool-use
 *   node hooks/run-hook.mjs stop
 */

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { evaluateSessionStart } from './lib/session-start.mjs';
import { evaluatePreToolUse } from './lib/pre-tool-use.mjs';
import { evaluateStopGate } from './lib/stop-gate.mjs';

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function getGitSummary(cwd) {
  if (!cwd) return '';
  try {
    const branch = execFileSync('git', ['branch', '--show-current'], {
      cwd,
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || 'detached';
    const statusRaw = execFileSync('git', ['status', '--short'], {
      cwd,
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const dirtyCount = statusRaw ? statusRaw.split(/\r?\n/).length : 0;
    return `${branch} (${dirtyCount === 0 ? 'clean' : `dirty: ${dirtyCount}`})`;
  } catch {
    return '';
  }
}

function main() {
  const eventArg = (process.argv[2] ?? '').trim().toLowerCase();
  const rawInput = readStdin();

  let payload;
  try {
    payload = rawInput.trim() ? JSON.parse(rawInput) : {};
  } catch {
    if (eventArg === 'pre-tool-use') {
      process.stdout.write(
        JSON.stringify({
          decision: 'ask',
          reason: 'BlueJ hook input parse error; confirm manually.',
        }),
      );
    } else {
      process.stdout.write('{}');
    }
    process.exit(0);
  }

  try {
    let output = {};
    if (eventArg === 'session-start') {
      const workspaceDir =
        (typeof payload?.cwd === 'string' && payload.cwd) ||
        (Array.isArray(payload?.workspacePaths) && payload.workspacePaths[0]) ||
        '';
      output = evaluateSessionStart(payload, { gitSummary: getGitSummary(workspaceDir) });
    } else if (eventArg === 'pre-tool-use') {
      output = evaluatePreToolUse(payload);
    } else if (eventArg === 'stop') {
      let transcriptText = '';
      if (typeof payload?.transcriptPath === 'string' && fs.existsSync(payload.transcriptPath)) {
        try {
          transcriptText = fs.readFileSync(payload.transcriptPath, 'utf8');
        } catch {
          transcriptText = '';
        }
      }
      output = evaluateStopGate(payload, transcriptText);
    }
    process.stdout.write(JSON.stringify(output));
  } catch (err) {
    if (eventArg === 'pre-tool-use') {
      process.stdout.write(
        JSON.stringify({
          decision: 'ask',
          reason: `BlueJ PreToolUse unexpected error (${err?.message ?? 'unknown'}); confirm manually.`,
        }),
      );
    } else {
      process.stdout.write('{}');
    }
  }

  process.exit(0);
}

main();
