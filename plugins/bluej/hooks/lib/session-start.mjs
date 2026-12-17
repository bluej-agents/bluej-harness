/**
 * Pure SessionStart hook evaluator for BlueJ.
 * Inspects workspace memory state (memory/STATE.md) and optional git summary,
 * emitting a compact (<= 6 lines) startup context reminder.
 */

import fs from 'node:fs';
import path from 'node:path';

const MAX_HOT_STATE_LINES = 120;

function countLines(text) {
  if (!text) return 0;
  return text.replace(/\r?\n$/, '').split(/\r?\n/).length;
}

export function evaluateSessionStart(input, options = {}) {
  const workspaceDir =
    (typeof input?.cwd === 'string' && input.cwd.trim()) ||
    (Array.isArray(input?.workspacePaths) && input.workspacePaths[0]) ||
    '';

  const lines = ['[BlueJ SessionStart] Active deterministic guardrails: PreToolUse safety + Stop verification gate.'];

  if (options.gitSummary) {
    lines.push(`Git: ${options.gitSummary}`);
  }

  if (workspaceDir && fs.existsSync(workspaceDir)) {
    const statePath = path.join(workspaceDir, 'memory', 'STATE.md');
    if (fs.existsSync(statePath)) {
      try {
        const content = fs.readFileSync(statePath, 'utf8');
        const lineCount = countLines(content);
        if (lineCount > MAX_HOT_STATE_LINES) {
          lines.push(
            `Memory warning: memory/STATE.md has ${lineCount}/${MAX_HOT_STATE_LINES} lines (exceeds hot-state cap; archive completed items to memory/LOG.md).`,
          );
        } else {
          lines.push(`Memory: memory/STATE.md ready (${lineCount}/${MAX_HOT_STATE_LINES} lines).`);
        }
      } catch {
        lines.push('Memory: memory/STATE.md detected (unreadable).');
      }
    } else {
      lines.push('Memory: no memory/STATE.md found (activate memory-kit skill to bootstrap 4-layer memory).');
    }
  }

  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: lines.slice(0, 6).join('\n'),
        },
      },
    ],
  };
}
