# BlueJ Workflow Evals

Inspired by the 3-tier evaluation architecture in `addyosmani/agent-skills`, this directory validates the BlueJ workflow itself as testable software:

1. `structural/` — Zero-dependency deterministic checks for Antigravity plugin manifest schema, skill YAML frontmatter, context budget caps, markdown link integrity, English-only plugin/eval hygiene, LF line endings, relative-path discipline, and plugin isolation.
2. `routing/` — Trigger & routing tests verifying that user prompts activate the right BlueJ skill without collisions (planned for v0.5).
3. `behavioral/` — Scenario rubrics verifying that agents follow anti-rationalization rules and verification exit criteria under pressure (planned for v0.5).

## Running Structural Evals

From the repository root (requires Node.js v20+):

```bash
node evals/structural/run.mjs
node --test evals/structural/memory-kit.test.mjs
```

Optional flags:
- `--json` — Emit machine-readable JSON results for CI pipelines.
- `--root <dir>` — Validate an alternate root directory (useful for negative fixture tests).
