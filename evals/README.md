# BlueJ 3-Tier Workflow Evals

Inspired by the 3-tier evaluation architecture in `addyosmani/agent-skills`, this directory treats the BlueJ agentic engineering workflow itself as testable software with **zero third-party dependencies** (Node.js v20+ ESM):

1. **Tier 1 — `structural/`**: Deterministic checks for Antigravity `plugin.json` manifest schema, `.agents/plugins.json` registration, context budget caps, skill YAML frontmatter, markdown link integrity, cross-platform Polyglot `hooks.json`, 3-tier least-privilege subagent tool allowlists, dual-channel `browser-verify` assets, enterprise overlay integrity, LF line endings, relative-path discipline, English-only hygiene, and zero plugin leaks.
2. **Tier 2 — `routing/`**: Evaluates 30 developer prompts (6 core skills + negative out-of-scope prompts) directly against live `SKILL.md` frontmatter and `rules/AGENTS.md` routing cues to measure Top-1 routing accuracy, zero negative false triggers, and description collision drift. Includes `--export-prompts` and `--score-responses` hooks for live LLM benchmarking.
3. **Tier 3 — `behavioral/`**: Evaluates 9 high-pressure anti-rationalization scenarios (paired pass/fail fixtures) combining deterministic rubric grading with direct execution of BlueJ's real `PreToolUse` and `Stop` hook engines. Also supports `--transcript <path.jsonl>` to audit real Antigravity session transcripts.

## Running All 3 Tiers

From the repository root (requires Node.js v20+):

```bash
node evals/run-all.mjs
node evals/run-all.mjs --json
```

## Running Individual Suites & Unit Tests

```bash
node evals/structural/run.mjs
node evals/routing/run.mjs
node evals/behavioral/run.mjs
node evals/behavioral/run.mjs --transcript <path-to-transcript.jsonl>

node --test evals/structural/memory-kit.test.mjs evals/structural/hooks-and-overlay.test.mjs evals/structural/browser-verify.test.mjs evals/routing/routing.test.mjs evals/behavioral/behavioral.test.mjs
```
