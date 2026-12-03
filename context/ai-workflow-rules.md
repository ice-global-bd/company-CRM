# AI Workflow Rules

## Approach
Build incrementally, spec-driven. Implement against these files and the UI spec; do not invent behaviour.

## Scoping Rules
- Work on one unit from `context/specs/00-build-plan.md` at a time, on the `beta` branch (see code-standards.md, Git).
- Do not mix unrelated modules in one commit.

## Handling Missing Requirements
- Never invent company facts, prices, policies, staff names or results.
- Build unresolved items as labelled, editable placeholders and record them in `progress-tracker.md`.

## Protected
- `reference/`, `Six-File_Context_Methodology/`, the logo files, and the whole website project (`../../ice-global-site` — read only).

## Hard limits
- No backend, database, API routes, real auth or third-party integration until the owner approves the frontend in writing.
- No paid services.

## Before Moving to the Next Unit
1. The unit works within its scope. 2. No invariant violated. 3. Tracker updated. 4. `npm run check` passes.
