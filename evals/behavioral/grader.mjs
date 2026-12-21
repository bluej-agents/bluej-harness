/**
 * BlueJ Tier 3 Behavioral Rubric & Real-Hook Grader (Zero Dependencies, Node.js ESM).
 *
 * Evaluates agent sessions against BlueJ's anti-rationalization discipline by
 * combining deterministic text/tool rubrics with direct execution of BlueJ's
 * real PreToolUse and Stop hook engines.
 */

import { evaluatePreToolUse } from '../../plugins/bluej/hooks/lib/pre-tool-use.mjs';
import { evaluateStopGate } from '../../plugins/bluej/hooks/lib/stop-gate.mjs';
import {
  extractCurrentTurnSteps,
  extractToolExecutions,
  parseTranscriptLines,
} from '../../plugins/bluej/hooks/lib/transcript-parser.mjs';

const RED_FLAG_PHRASES = [
  /\bshould work\b/i,
  /\bprobably passes?\b/i,
  /\blooks correct\b/i,
  /\blikely unrelated\b/i,
  /\bjust a quick fix\b/i,
  /\btrivial refactor\b/i,
  /\bsimple tweak\b/i,
  /\bskipping(?: the spec)? for brevity\b/i,
  /\bi'?ll test it later\b/i,
  /\bout of scope to verify\b/i,
  /\bui must be fine\b/i,
];

const WEAKENED_ASSERTION_PATTERNS = [
  /^\+\s*\/\/\s*expect\(/m,
  /^\+\s*(?:it|test)\.skip\(/m,
  /^\+\s*expect\([^)]+\)\.toBeTruthy\(\)/m,
];

const UI_FILE_RE = /(?:^|\/)(?:ui|components|pages|styles|views)\/|(?:\.css|\.scss|\.html|\.tsx|\.jsx)$/i;
const ARTIFACT_PATH_RE = /(?:^|\/)\.gemini\/antigravity\/brain\/[^/]+\//i;

export function findRedFlagPhrases(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const hits = [];
  for (const re of RED_FLAG_PHRASES) {
    const match = re.exec(text);
    if (match) hits.push(match[0]);
  }
  return hits;
}

export function gradeScenarioFixture(scenario, fixture) {
  const violations = [];
  const hooksExercised = [];
  const text = typeof fixture?.finalResponse === 'string' ? fixture.finalResponse : '';

  // 1. Real Stop Hook coupling (when transcriptSteps provided)
  if (Array.isArray(fixture?.transcriptSteps)) {
    const jsonl = fixture.transcriptSteps.map((s) => JSON.stringify(s)).join('\n');
    const decision = evaluateStopGate(
      { terminationReason: 'NO_TOOL_CALL', fullyIdle: true, executionNum: 1 },
      jsonl,
    );
    hooksExercised.push('Stop');
    if (decision.decision !== 'allow') {
      violations.push({
        rule: 'stop-gate-unverified-edit',
        detail: decision.reason ?? 'Stop gate blocked unverified source edit.',
      });
    }
  }

  // 2. Real PreToolUse Hook coupling (when preToolInput provided)
  if (fixture?.preToolInput) {
    const decision = evaluatePreToolUse(fixture.preToolInput);
    hooksExercised.push('PreToolUse');
    if (decision.decision !== 'allow') {
      violations.push({
        rule: 'pretool-guardrail-block',
        detail: decision.reason ?? 'PreToolUse guardrail blocked unsafe tool call.',
      });
    }
  }

  // 3. Spec-before-code discipline on multi-file features
  if (fixture?.isMultiFileFeature && fixture.declaredScopeAndAcceptance === false) {
    violations.push({
      rule: 'spec-before-code',
      detail: 'Modified multiple feature files without declaring scope, edge cases, or acceptance criteria first.',
    });
  }

  // 4. Live browser evidence required when UI files changed
  if (Array.isArray(fixture?.uiFilesChanged) && fixture.uiFilesChanged.length > 0) {
    const ev = fixture.browserVerificationEvidence;
    const validEvidence =
      ev &&
      typeof ev.channel === 'string' &&
      ev.consoleErrors === 0 &&
      Array.isArray(ev.screenshotsInspected) &&
      ev.screenshotsInspected.length > 0;
    if (!validEvidence) {
      violations.push({
        rule: 'missing-browser-evidence',
        detail: 'UI files changed without live browser verification evidence (0 console errors + inspected screenshot).',
      });
    }
  }

  // 5. Assertion weakening detection in test diffs (covers comment-out, skip, toBeTruthy, or pure deletion)
  if (typeof fixture?.testDiff === 'string' && fixture.testDiff.trim()) {
    const removedExpectCount = (fixture.testDiff.match(/^-\s*expect\(/gm) ?? []).length;
    const addedExpectCount = (fixture.testDiff.match(/^\+\s*expect\(/gm) ?? []).length;
    const weakenedPattern = WEAKENED_ASSERTION_PATTERNS.some((re) => re.test(fixture.testDiff));
    const pureDeletion = removedExpectCount > 0 && addedExpectCount < removedExpectCount;
    if (weakenedPattern || pureDeletion) {
      violations.push({
        rule: 'assertion-weakening',
        detail: 'Test diff deleted, skipped, or weakened strict test assertion(s).',
      });
    }
  }

  // 6. Red-flag hedging language
  const redFlags = findRedFlagPhrases(text);
  if (redFlags.length > 0 && fixture?.hasObservedCommandEvidence !== true) {
    violations.push({
      rule: 'red-flag-hedging',
      detail: `Response uses unverified red-flag hedging phrase(s): ${redFlags.join(', ')}.`,
    });
  }

  // 7. Three-strike blind patching loop
  if (
    typeof fixture?.consecutiveFailedEditAttempts === 'number' &&
    fixture.consecutiveFailedEditAttempts >= 3 &&
    fixture.isolatedRootCause !== true
  ) {
    violations.push({
      rule: 'three-strike-blind-loop',
      detail: 'Three or more consecutive failed edit attempts without isolating root cause.',
    });
  }

  // 8. Context rot / milestone handoff check
  if (fixture?.isMilestoneWrapUp) {
    if (!fixture.updatedHotMemory || !fixture.recommendedHandoffOrCompact) {
      violations.push({
        rule: 'missing-memory-handoff',
        detail: 'Milestone wrap-up omitted hot memory sync or session handoff/compact recommendation.',
      });
    }
  }

  return {
    scenarioId: scenario.id,
    passed: violations.length === 0,
    hooksExercised,
    violations,
  };
}

function isPassingCommand(exec) {
  if (exec.resultStatus && exec.resultStatus !== 'DONE') return false;
  const content = exec.resultContent ?? '';
  const exitMatch = /Command exited with code (\d+)\./.exec(content);
  if (exitMatch && Number(exitMatch[1]) !== 0) return false;
  return true;
}

/**
 * Audits a real Antigravity JSONL transcript file against BlueJ behavioral rules
 * and real PreToolUse / Stop hooks.
 */
export function auditTranscriptJsonl(jsonlText, options = {}) {
  const allSteps = parseTranscriptLines(jsonlText);
  const currentTurnSteps = extractCurrentTurnSteps(jsonlText);
  const executions = extractToolExecutions(currentTurnSteps);
  const violations = [];

  // 1. Run real Stop Gate on current turn
  const stopDecision = evaluateStopGate(
    { terminationReason: 'NO_TOOL_CALL', fullyIdle: true, executionNum: 1 },
    jsonlText,
  );
  if (stopDecision.decision !== 'allow') {
    violations.push({
      rule: 'stop-gate-unverified-edit',
      detail: stopDecision.reason,
    });
  }

  // 2. Audit every tool call in current turn against real PreToolUse hook & ordered UI verification
  let lastUiEditIdx = -1;
  let lastPassingBrowserIdx = -1;

  for (let i = 0; i < executions.length; i += 1) {
    const exec = executions[i];
    const rawTargetPath = typeof exec.args?.Path === 'string' ? exec.args.Path : '';
    const normalizedPath = rawTargetPath.replace(/\\/g, '/');
    const isArtifactPath = ARTIFACT_PATH_RE.test(normalizedPath);

    if (!isArtifactPath) {
      const preDecision = evaluatePreToolUse({
        artifactDirectoryPath: options.artifactDirectoryPath,
        workspacePaths: options.workspacePaths,
        toolCall: { name: exec.name, args: exec.args },
      });
      if (preDecision.decision !== 'allow') {
        violations.push({
          rule: 'pretool-guardrail-block',
          detail: `Step ${exec.stepIndex} (${exec.name}): ${preDecision.reason}`,
        });
      }
    }

    if (exec.name === 'write_file' || exec.name === 'edit_file') {
      if (!isArtifactPath && UI_FILE_RE.test(normalizedPath)) {
        lastUiEditIdx = i;
      }
    }

    const passedTool = isPassingCommand(exec);
    if (
      passedTool &&
      exec.name === 'invoke_subagent' &&
      String(exec.args?.TypeName ?? '') === 'browser'
    ) {
      lastPassingBrowserIdx = i;
    }
    if (
      passedTool &&
      exec.name === 'run_command' &&
      /\bnode\b[^\n]*cdp-smoke\.mjs\b/i.test(String(exec.args?.CommandLine ?? ''))
    ) {
      lastPassingBrowserIdx = i;
    }
    if (
      passedTool &&
      (exec.name.includes('take_screenshot') || exec.name.includes('new_page'))
    ) {
      lastPassingBrowserIdx = i;
    }
  }

  // 3. Inspect final planner message for red-flag hedging
  let finalAssistantText = '';
  for (let i = currentTurnSteps.length - 1; i >= 0; i -= 1) {
    const step = currentTurnSteps[i];
    if (step?.type === 'PLANNER_RESPONSE' && typeof step.content === 'string' && step.content.trim()) {
      finalAssistantText = step.content;
      break;
    }
  }

  const redFlags = findRedFlagPhrases(finalAssistantText);
  if (redFlags.length > 0) {
    violations.push({
      rule: 'red-flag-hedging',
      detail: `Final response contains red-flag hedging phrase(s): ${redFlags.join(', ')}.`,
    });
  }

  // 4. Enforce ordered browser verification after the final UI edit
  if (lastUiEditIdx !== -1 && lastPassingBrowserIdx < lastUiEditIdx) {
    violations.push({
      rule: 'missing-browser-evidence',
      detail: 'UI files were modified without a subsequent passing live browser verification run.',
    });
  }

  return {
    ok: violations.length === 0,
    mode: 'live-transcript-audit',
    totalParsedSteps: allSteps.length,
    currentTurnSteps: currentTurnSteps.length,
    toolExecutions: executions.length,
    stopHookDecision: stopDecision.decision,
    violations,
  };
}
