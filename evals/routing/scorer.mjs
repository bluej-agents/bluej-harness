/**
 * Deterministic Skill Routing Scorer (Zero Dependencies, Node.js ESM).
 *
 * Reads live SKILL.md YAML frontmatter and plugin rules/AGENTS.md routing cues
 * directly from disk, computing weighted TF-IDF + phrase + anti-trigger scores
 * and detecting description collisions across skills.
 */

import fs from 'node:fs';
import path from 'node:path';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
  'has', 'have', 'how', 'in', 'into', 'is', 'it', 'its', 'not', 'of', 'on',
  'or', 'our', 's', 'so', 'that', 'the', 'their', 'this', 'to', 'use', 'using',
  'we', 'when', 'with', 'without', 'you', 'your', 'instead', 'should', 'what',
  'where', 'which', 'about', 'can', 'will', 'all', 'also', 'just', 'only',
]);

const MIN_TRIGGER_SCORE = 1.6;
const MAX_PAIRWISE_COLLISION_SIMILARITY = 0.72;
const MIN_CANONICAL_MARGIN = 0.12;

export function stemToken(raw) {
  let token = raw.toLowerCase();
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1);
  return token;
}

export function tokenize(text) {
  if (typeof text !== 'string') return [];
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const tokens = [];
  for (const raw of rawTokens) {
    if (raw.includes('-')) {
      tokens.push(raw);
      for (const part of raw.split('-')) {
        if (part.length >= 2 && !STOP_WORDS.has(part)) {
          tokens.push(stemToken(part));
        }
      }
    } else if (raw.length >= 2 && !STOP_WORDS.has(raw)) {
      tokens.push(stemToken(raw));
    }
  }
  return tokens;
}

function makeBigrams(tokens) {
  const result = [];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    result.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return result;
}

function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return null;
  const lines = normalized.split('\n');
  let endIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') {
      endIndex = i;
      break;
    }
  }
  if (endIndex === -1) return null;

  const fmLines = lines.slice(1, endIndex);
  const fields = {};
  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i += 1;
      continue;
    }
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) {
      i += 1;
      continue;
    }
    const key = match[1];
    const rest = match[2].trim();
    if (rest === '>' || rest === '>-' || rest === '|' || rest === '|-') {
      const block = [];
      i += 1;
      while (i < fmLines.length && (/^\s+/.test(fmLines[i]) || fmLines[i].trim() === '')) {
        block.push(fmLines[i].trim());
        i += 1;
      }
      fields[key] = block.filter(Boolean).join(rest.startsWith('>') ? ' ' : '\n').trim();
    } else {
      fields[key] = rest.replace(/^['"]|['"]$/g, '');
      i += 1;
    }
  }
  return fields;
}

function extractRoutingCuesFromRules(pluginDir) {
  const rulesPath = path.join(pluginDir, 'rules', 'AGENTS.md');
  const cues = new Map();
  if (!fs.existsSync(rulesPath)) return cues;

  const lines = fs.readFileSync(rulesPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = /^\s*-\s+\*\*(.+?)\*\*\s*:\s*`([a-z0-9-]+)`/i.exec(line);
    if (match) {
      const cueText = match[1].trim();
      const skillName = match[2].trim();
      cues.set(skillName, `${cues.get(skillName) ?? ''} ${cueText}`.trim());
    }
  }
  return cues;
}

export function loadLiveSkills(rootDir) {
  const pluginDir = path.join(rootDir, 'plugins', 'bluej');
  const skillsDir = path.join(pluginDir, 'skills');
  if (!fs.existsSync(skillsDir)) {
    throw new Error(`Skills directory not found: ${skillsDir}`);
  }

  const ruleCues = extractRoutingCuesFromRules(pluginDir);
  const dirs = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const rawEntries = [];
  for (const dirName of dirs) {
    const skillPath = path.join(skillsDir, dirName, 'SKILL.md');
    if (!fs.existsSync(skillPath)) continue;
    const raw = fs.readFileSync(skillPath, 'utf8');
    const fm = parseFrontmatter(raw);
    if (!fm?.name || !fm?.description) continue;
    rawEntries.push({ name: fm.name, description: fm.description });
  }

  const allSkillNames = rawEntries.map((e) => e.name);
  const skills = [];
  for (const entry of rawEntries) {
    const desc = entry.description;
    const doNotIdx = desc.search(/\bDo not\b/i);
    const positiveDesc = doNotIdx >= 0 ? desc.slice(0, doNotIdx).trim() : desc;
    const rawDoNot = doNotIdx >= 0 ? desc.slice(doNotIdx).trim() : '';
    // Only treat explicit task-exclusion clauses ("Do not use for/before/when...")
    // as negative routing exclusions; behavioral reminders ("Do not skip tests") are not exclusions.
    const negativeDesc = /\bDo not use\b/i.test(rawDoNot) ? rawDoNot : '';

    // Strip parenthetical cross-references to sibling skills dynamically so
    // entrypoint routers do not steal sibling skill triggers.
    const siblingNames = allSkillNames.filter((n) => n !== entry.name);
    const cleanedPositive = positiveDesc.replace(/\([^)]*\)/g, (group) => {
      const lowerGroup = group.toLowerCase();
      if (siblingNames.some((sib) => lowerGroup.includes(sib))) {
        return '';
      }
      return group;
    });

    const cueText = ruleCues.get(entry.name) ?? '';
    const positiveTokens = tokenize(`${entry.name} ${cleanedPositive} ${cueText}`);
    const negativeTokens = tokenize(negativeDesc);

    skills.push({
      name: entry.name,
      description: desc,
      positiveDesc,
      negativeDesc,
      cueText,
      positiveTokens,
      positiveBigrams: makeBigrams(positiveTokens),
      negativeTokens,
      negativeBigrams: makeBigrams(negativeTokens),
    });
  }

  return skills;
}

function buildIdfMap(skills) {
  const df = new Map();
  const N = Math.max(1, skills.length);

  for (const skill of skills) {
    const unique = new Set([...skill.positiveTokens, ...skill.positiveBigrams]);
    for (const term of unique) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const idf = new Map();
  for (const [term, count] of df.entries()) {
    idf.set(term, Math.log((N + 1) / (count + 0.5)) + 0.75);
  }
  return idf;
}

function cosineSimilarity(tokensA, tokensB, idf) {
  const freqA = new Map();
  const freqB = new Map();
  for (const t of tokensA) freqA.set(t, (freqA.get(t) ?? 0) + 1);
  for (const t of tokensB) freqB.set(t, (freqB.get(t) ?? 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [t, c] of freqA) {
    const w = c * (idf.get(t) ?? 1);
    normA += w * w;
    if (freqB.has(t)) {
      dot += w * (freqB.get(t) * (idf.get(t) ?? 1));
    }
  }
  for (const [t, c] of freqB) {
    const w = c * (idf.get(t) ?? 1);
    normB += w * w;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function checkSkillDescriptionQuality(skills) {
  const failures = [];
  const idf = buildIdfMap(skills);

  for (const skill of skills) {
    if (!/\buse when\b|\buse after\b|\bentrypoint\b/i.test(skill.description)) {
      failures.push(`${skill.name}: description lacks explicit trigger cue ("Use when..." / "Use after...").`);
    }
  }

  const collisions = [];
  for (let i = 0; i < skills.length; i += 1) {
    for (let j = i + 1; j < skills.length; j += 1) {
      const a = skills[i];
      const b = skills[j];
      const sim = cosineSimilarity(
        tokenize(a.positiveDesc),
        tokenize(b.positiveDesc),
        idf,
      );
      if (sim >= MAX_PAIRWISE_COLLISION_SIMILARITY) {
        const msg = `Description collision between "${a.name}" and "${b.name}" (similarity=${sim.toFixed(2)} >= ${MAX_PAIRWISE_COLLISION_SIMILARITY}).`;
        collisions.push({ pair: [a.name, b.name], similarity: Number(sim.toFixed(3)), message: msg });
        failures.push(msg);
      }
    }
  }

  return { failures, collisions };
}

export function routePrompt(prompt, skills) {
  const idf = buildIdfMap(skills);
  const promptTokens = tokenize(prompt);
  const promptTokenSet = new Set(promptTokens);
  const promptBigramSet = new Set(makeBigrams(promptTokens));
  const lowerPrompt = prompt.toLowerCase();

  // Compute global anti-trigger hits purely from live SKILL.md "Do not ..." clauses.
  const ranked = skills.map((skill) => {
    let score = 0;
    const matchedTerms = [];

    if (lowerPrompt.includes(skill.name)) {
      score += 5.0;
      matchedTerms.push(`name:${skill.name}`);
    }

    const skillPosSet = new Set(skill.positiveTokens);
    const skillBigramSet = new Set(skill.positiveBigrams);
    const skillCueSet = new Set(tokenize(skill.cueText));

    for (const tok of promptTokenSet) {
      if (skillPosSet.has(tok)) {
        const weight = idf.get(tok) ?? 1.0;
        const cueBonus = skillCueSet.has(tok) ? 0.5 : 0;
        score += weight + cueBonus;
        matchedTerms.push(tok);
      }
    }

    for (const bg of promptBigramSet) {
      if (skillBigramSet.has(bg)) {
        score += (idf.get(bg) ?? 1.2) * 1.4;
        matchedTerms.push(`phrase:${bg}`);
      }
    }

    // Apply anti-trigger penalties strictly driven by live "Do not ..." clauses
    if (skill.negativeTokens.length > 0) {
      const negSet = new Set(skill.negativeTokens);
      const negBigramSet = new Set(skill.negativeBigrams);
      let negTokenHits = 0;
      let negBigramHits = 0;
      for (const tok of promptTokenSet) {
        if (negSet.has(tok)) negTokenHits += 1;
      }
      for (const bg of promptBigramSet) {
        if (negBigramSet.has(bg)) negBigramHits += 1;
      }
      if (negBigramHits >= 1) {
        score -= negBigramHits * 2.5 + negTokenHits * 0.75;
      } else if (negTokenHits >= 3) {
        score -= negTokenHits * 1.1;
      }
    }

    return {
      skill: skill.name,
      score: Number(score.toFixed(3)),
      matchedTerms,
    };
  });

  ranked.sort((a, b) => b.score - a.score || a.skill.localeCompare(b.skill));

  const top = ranked[0];
  const runnerUp = ranked[1];
  const predicted = top && top.score >= MIN_TRIGGER_SCORE ? top.skill : 'none';
  const margin =
    top && runnerUp && top.score > 0
      ? Number(((top.score - runnerUp.score) / top.score).toFixed(3))
      : 1;

  return {
    predicted,
    topScore: top?.score ?? 0,
    runnerUp: runnerUp?.skill ?? null,
    runnerUpScore: runnerUp?.score ?? 0,
    margin,
    ranking: ranked.slice(0, 3),
  };
}

export function evaluateRoutingSuite({ rootDir, cases, externalResponses = null }) {
  const skills = loadLiveSkills(rootDir);
  const { failures: descriptionQualityFailures, collisions } = checkSkillDescriptionQuality(skills);

  const results = [];
  let positiveTotal = 0;
  let positiveCorrect = 0;
  let canonicalTotal = 0;
  let canonicalCorrect = 0;
  let negativeTotal = 0;
  let negativeFalseTriggers = 0;
  const failedCases = [];

  for (const item of cases) {
    let predicted;
    let margin = 1;
    let ranking = [];

    if (externalResponses) {
      predicted = externalResponses[item.id] ?? 'none';
    } else {
      const routed = routePrompt(item.prompt, skills);
      predicted = routed.predicted;
      margin = routed.margin;
      ranking = routed.ranking;
    }

    const isNegative = item.expected === 'none';
    let passed = predicted === item.expected;
    let failureReason = null;

    if (!passed) {
      failureReason = `Expected "${item.expected}", routed to "${predicted}"`;
    } else if (!externalResponses && !isNegative && item.canonical && margin < MIN_CANONICAL_MARGIN) {
      passed = false;
      failureReason = `Collision margin too low (${margin} < ${MIN_CANONICAL_MARGIN}) against runner-up "${ranking[1]?.skill}"`;
    }

    if (isNegative) {
      negativeTotal += 1;
      if (predicted !== 'none') negativeFalseTriggers += 1;
    } else {
      positiveTotal += 1;
      if (passed) positiveCorrect += 1;
    }

    if (item.canonical) {
      canonicalTotal += 1;
      if (passed) canonicalCorrect += 1;
    }

    const entry = {
      id: item.id,
      canonical: Boolean(item.canonical),
      expected: item.expected,
      predicted,
      margin,
      passed,
      failureReason,
    };
    results.push(entry);
    if (!passed) failedCases.push(entry);
  }

  const positiveAccuracy = positiveTotal > 0 ? Number((positiveCorrect / positiveTotal).toFixed(4)) : 1;
  const canonicalAccuracy = canonicalTotal > 0 ? Number((canonicalCorrect / canonicalTotal).toFixed(4)) : 1;
  const ok =
    descriptionQualityFailures.length === 0 &&
    positiveAccuracy >= 0.9 &&
    canonicalAccuracy === 1 &&
    negativeFalseTriggers === 0;

  return {
    ok,
    mode: externalResponses ? 'external-llm-responses' : 'deterministic-frontmatter',
    skillsEvaluated: skills.map((s) => s.name),
    totalCases: cases.length,
    positiveTotal,
    positiveCorrect,
    positiveAccuracy,
    canonicalTotal,
    canonicalCorrect,
    canonicalAccuracy,
    negativeTotal,
    negativeFalseTriggers,
    collisions,
    descriptionQualityFailures,
    failedCases,
    results,
  };
}
