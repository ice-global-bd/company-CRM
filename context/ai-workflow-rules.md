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
- `docs/spec/`, `docs/methodology/`, the logo files, and the whole website project (`../../ice-global-site` — read only).

## Hard limits
- Do not deploy or add a third-party connector without the owner asking.
- Keep both data modes working: demonstration and connected.
- Database access and secrets stay in `backend/`; never in frontend code.
- No paid services.

## Daily report
Keep one file per working day in `everyday-report/`, named like `03-dec-2026.md`: non-technical
summary, then technical detail, verification, and what is not done.

## Before Moving to the Next Unit
1. The unit works within its scope. 2. No invariant violated. 3. Tracker updated. 4. `npm run check` passes; for backend changes, `npm test` in `backend/` passes.
