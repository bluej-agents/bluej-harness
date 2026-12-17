/**
 * Pure Antigravity JSONL transcript parser for BlueJ lifecycle hooks.
 * Zero external dependencies; deterministic and safe on malformed lines.
 */

export function unwrapArg(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === 'string') return parsed;
    } catch {
      return value;
    }
  }
  return value;
}

export function parseTranscriptLines(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const steps = [];
  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        steps.push(parsed);
      }
    } catch {
      // Ignore partial or corrupted lines gracefully
    }
  }
  return steps;
}

export function extractCurrentTurnSteps(rawText) {
  const steps = parseTranscriptLines(rawText);
  if (steps.length === 0) return [];
  let lastUserIdx = -1;
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (steps[i].type === 'USER_INPUT') {
      lastUserIdx = i;
      break;
    }
  }
  return lastUserIdx === -1 ? steps : steps.slice(lastUserIdx + 1);
}

/**
 * Pairs each tool call emitted in PLANNER_RESPONSE steps with its subsequent
 * GENERIC result step in execution order.
 */
export function extractToolExecutions(steps) {
  const executions = [];
  let i = 0;

  while (i < steps.length) {
    const step = steps[i];
    const toolCalls = Array.isArray(step?.tool_calls) ? step.tool_calls : [];

    if (step?.type === 'PLANNER_RESPONSE' && toolCalls.length > 0) {
      let cursor = i + 1;
      for (const call of toolCalls) {
        let resultStep = null;
        while (cursor < steps.length) {
          const candidate = steps[cursor];
          if (candidate?.type === 'PLANNER_RESPONSE' || candidate?.type === 'USER_INPUT') {
            break;
          }
          if (candidate?.type === 'GENERIC') {
            resultStep = candidate;
            cursor += 1;
            break;
          }
          cursor += 1;
        }

        const rawArgs = call?.args && typeof call.args === 'object' ? call.args : {};
        const args = {};
        for (const [key, val] of Object.entries(rawArgs)) {
          args[key] = unwrapArg(val);
        }

        executions.push({
          stepIndex: step.step_index ?? i,
          name: typeof call?.name === 'string' ? call.name : '',
          args,
          resultStatus: resultStep?.status ?? null,
          resultContent: typeof resultStep?.content === 'string' ? resultStep.content : '',
        });
      }
      i = cursor;
    } else {
      i += 1;
    }
  }

  return executions;
}
