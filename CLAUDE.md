## Application Building Context

Read the following files in order before implementing
or making any architectural decision:

1. `context/project-overview.md` — product definition, goals, features, and scope
2. `context/architecture.md` — system structure, boundaries, data model, and invariants
3. `context/ui-context.md` — theme, colors, typography, and component conventions
4. `context/code-standards.md` — implementation rules and conventions
5. `context/ai-workflow-rules.md` — development workflow, scoping rules, and delivery approach
6. `context/progress-tracker.md` — current phase, completed work, open questions, and next steps

Build order: `context/specs/00-build-plan.md`.
UI source of truth: `docs/spec/ICE_Global_CRM_Frontend_UI_UX_Spec.md` and `docs/spec/reference/`.
Methodology: `docs/methodology/guide.md`.

Update `context/progress-tracker.md` after each meaningful implementation change.
At the end of each working day, add or update `everyday-report/DD-mmm-YYYY.md`
(non-technical summary first, then technical detail).

If implementation changes the architecture, scope, or standards documented in the
context files, update the relevant file before continuing.

The backend lives in `backend/` (own packages; see `backend/README.md`). The owner asked for it on
5 December 2026, then asked for the frontend to be connected: `npm run dev` is the demonstration,
`npm run dev:live` uses the backend.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## ponytail

Ponytail runs in **ultra** mode in this project: push back on any part of a request the need does not justify. Switch with `/ponytail lite|full|ultra`.
