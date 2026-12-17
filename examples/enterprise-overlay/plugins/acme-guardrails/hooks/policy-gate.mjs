#!/usr/bin/env node
/**
 * Acme Guardrails PreToolUse Hook Runner (Layer 2 Enterprise Overlay)
 * Reads Antigravity camelCase JSON on stdin, evaluates policy.json, writes
 * decision JSON on stdout, and always exits 0.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateOrgPolicy } from './lib/policy-engine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const POLICY_PATH = path.resolve(__dirname, '..', 'policy.json');

function main() {
  let raw = '';
  try {
    raw = fs.readFileSync(0, 'utf8');
  } catch {
    raw = '';
  }

  try {
    const payload = raw.trim() ? JSON.parse(raw) : {};
    const policy = JSON.parse(fs.readFileSync(POLICY_PATH, 'utf8'));
    const decision = evaluateOrgPolicy(payload, policy);
    process.stdout.write(JSON.stringify(decision));
  } catch (err) {
    process.stdout.write(
      JSON.stringify({
        decision: 'deny',
        reason: `Acme Org Policy fail-closed error: ${err?.message ?? 'invalid hook input'}.`,
      }),
    );
  }

  process.exit(0);
}

main();
