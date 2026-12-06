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
