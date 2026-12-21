/**
 * Pure Stop hook evaluator for BlueJ.
 * Prevents declaring completion when source code was modified in the current
 * turn without a subsequent passing verification command.
 */

import path from 'node:path';
import { extractCurrentTurnSteps, extractToolExecutions } from './transcript-parser.mjs';

const MAX_STOP_BLOCKS = 2;
const STOP_GATE_MARKER = 'BlueJ Stop Gate:';

const CODE_FILE_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.go', '.rs', '.java', '.kt', '.cs',
  '.cpp', '.cc', '.c', '.h', '.hpp',
]);

const VERIFY_COMMAND_RE =
  /\b(?:vitest|jest|pytest|mocha|ava|playwright|cypress|tsc|eslint|biome|ruff|mypy|flake8|phpunit|rspec)\b|\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|typecheck|lint|build|check|verify)\b|\bnode\s+--test\b|\b(?:cargo|go)\s+(?:test|build|vet|check)\b|\bevals\/(?:structural|routing|behavioral)\/run\.mjs\b|\bevals\/run-all\.mjs\b|\bhandoff-check\.mjs\b|\bcheck-memory\.mjs\b/i;

function isCodeFilePath(filePath) {
  if (typeof filePath !== 'string' || !filePath.trim()) return false;
  const normalized = filePath.replace(/\\/g, '/');
  const ext = path.posix.extname(normalized).toLowerCase();
  return CODE_FILE_EXTS.has(ext);
}

function isPassingVerificationExecution(exec) {
  if (exec.name !== 'run_command') return false;
  const cmd = typeof exec.args?.CommandLine === 'string' ? exec.args.CommandLine : '';
  if (!VERIFY_COMMAND_RE.test(cmd)) return false;
  if (exec.resultStatus && exec.resultStatus !== 'DONE') return false;

  const content = exec.resultContent ?? '';
  const exitMatch = /Command exited with code (\d+)\./.exec(content);
  if (exitMatch && Number(exitMatch[1]) !== 0) {
    return false;
  }
  return true;
}

function countPriorStopBlocks(steps) {
  let count = 0;
  for (const step of steps) {
    if (typeof step?.content === 'string' && step.content.includes(STOP_GATE_MARKER)) {
      count += 1;
    }
  }
  return count;
}

export function evaluateStopGate(input, transcriptText) {
  const terminationReason = input?.terminationReason ?? '';
  if (terminationReason !== 'NO_TOOL_CALL') {
    return { decision: 'allow' };
  }

  if (input?.fullyIdle === false) {
    return { decision: 'allow' };
  }

  if (typeof input?.executionNum === 'number' && input.executionNum > MAX_STOP_BLOCKS) {
    return { decision: 'allow' };
  }

  if (typeof transcriptText !== 'string' || !transcriptText.trim()) {
    return { decision: 'allow' };
  }

  const currentTurnSteps = extractCurrentTurnSteps(transcriptText);
  if (currentTurnSteps.length === 0) {
    return { decision: 'allow' };
  }

  if (countPriorStopBlocks(currentTurnSteps) >= MAX_STOP_BLOCKS) {
    return { decision: 'allow' };
  }

  const executions = extractToolExecutions(currentTurnSteps);
  let lastCodeEditIndex = -1;
  let lastEditedFile = '';

  for (let i = 0; i < executions.length; i += 1) {
    const exec = executions[i];
    if (exec.name === 'write_file' || exec.name === 'edit_file') {
      const targetPath = typeof exec.args?.Path === 'string' ? exec.args.Path : '';
      if (isCodeFilePath(targetPath)) {
        lastCodeEditIndex = i;
        lastEditedFile = path.posix.basename(targetPath.replace(/\\/g, '/'));
      }
    }
  }

  if (lastCodeEditIndex === -1) {
    return { decision: 'allow' };
  }

  for (let i = lastCodeEditIndex + 1; i < executions.length; i += 1) {
    if (isPassingVerificationExecution(executions[i])) {
      return { decision: 'allow' };
    }
  }

  return {
    decision: 'continue',
    reason: `${STOP_GATE_MARKER} source file "${lastEditedFile}" was modified in this turn without a fresh passing verification command afterward. Run the relevant test, typecheck, or build command and inspect its output before completing.`,
  };
}
