# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Phase 5 — frontend approval. **Waiting for the owner's review. Do not start Phase 6.**

## Current Goal

- Client demonstration of the frontend and collection of feedback.

## Completed

Units 01–12 in `specs/00-build-plan.md`, and the unit 13 checks listed in `handover-frontend-milestone-1.md`.

Owner review feedback: lead board columns can be resized (added beyond the spec, at the owner's request). Table columns can be resized too, in every data table. Fixed avatar initials showing “S0”.

Owner review feedback: app-like layout for phones, foldables and tablets (see ui-context.md).
Not verified: real devices, touch swipe gestures, home-screen install, dual-screen devices with a hinge gap (no special handling).
Installing needs HTTPS (a deployment) on Android; no deployment exists yet.

Owner review feedback: dark theme added (light default). Automated text-contrast scan found no failures on 18 routes at 1366px in both themes; icons, borders, charts, dialogs and hover states were not scanned.

Owner review feedback: visual redesign to remove a generic look (see ui-context.md, Surface style). It departs from the concept screens' stat cards and card styling; owner to confirm.

Owner review feedback: all reports on one page with detailed charts.

Unit 14: leads and clients separated, with client workspace, visa cases, document management and visa requirements.
Open: approved checklists and stages per visa category; document retention and who may view or delete files; whether converted leads should be listed anywhere under Leads.
Not built: deleting documents, bulk upload, email or message reminders, real file storage.

## In Progress

- None.

## Next Up

1. Owner review of the demo.
2. Decide the open questions below.
3. Close the known gaps the owner wants before approval.

## Known Gaps (frontend)

| # | Gap | Source |
|---|---|---|
| 1 | Detail drawer overlays from 768px up (bottom sheet below); spec asks for "beside content" at 1400 px and wider | spec 4.1, 12 |
| 2 | Only shell strings are in `src/i18n/en.ts`; module text is inline; no Bangla translation | spec 14 |
| 3 | Table "saved views" not built | spec 3.7 |
| 4 | Date ranges are presets; no custom range picker | spec 3.9 |
| 5 | Phone is one field with country code typed; no country-code selector | spec 3.5 |
| 6 | Unsaved-change warning covers dialog close and page reload, not in-app navigation from inline forms | spec 3.5 |
| 7 | Keyboard-only pass, WCAG contrast audit, screen-reader pass and 200% text zoom not performed | spec 13 |
| 8 | Permission-denied is per module; limited roles do not get field-level restrictions on most screens | spec 4.3 |
| 9 | Settings, availability, notification preferences and chatbot publish do not persist even across navigation | by design for the demo |
| 10 | No automated tests | — |
| 11 | Tables paginate in the browser; the adapter already accepts page, sort and filter parameters | prompt 13 |

## Known Issues

- Biome's native program does not start on the development PC (Microsoft Visual C++ runtime missing:
  `vcruntime140.dll`). `npm run lint` and `npm run check` fail there. Lint was run with the
  WebAssembly build of Biome 2.6.9 instead; its one remaining message is a Tailwind-directive parse
  notice on `globals.css`. Import-order assist was not run. Fix: install the VC++ 2015–2022 x64 runtime.
- The first six commits on `feat/frontend-milestone-1` group the work by area after it was built;
  they were not each built on their own.

## Open Questions

Spec section 18 items 1–15 are all unresolved. Additional ones from the owner's prompt:

| # | Question | What the build does now |
|---|---|---|
| A | Lead stages: the spec's [PDF] stages, or the prompt's suggested statuses (New, Assigned, Contacted, Interested, Follow-up Required, Appointment Scheduled, Converted, Not Interested, Closed)? | Spec stages; list is in `src/config/lists.ts` |
| B | Appointment statuses: spec says Requested / Attended, prompt says Pending / Completed | Spec labels |
| C | Dashboard money: spec says show "—", prompt asks realistic financial data | "—" by default; "Show demo money figures" switch; tables hold amounts labelled demo |
| D | The reference was called a PDF; a Markdown spec with PNG concepts was supplied. Is there also a PDF? | Built from the Markdown and `reference/` |
| E | Concept permission matrix differs from role limits (spec 7.1 vs 1.2) | Concept shown on dashboard, marked unconfirmed |

## Architecture Decisions

- Lucide icons instead of Font Awesome: the owner's prompt names Lucide (spec 2 was [PROPOSED]). Lucide has no brand marks, so channels use generic icons in channel colours.
- Added navigation: Students, Work visa clients, Documents (prompt 4.3, 4.4, 4.8). Students and work clients are views over lead records, not separate records.
- Added pages: `/finance/reconciliation` (spec 7.2) and `/finance/accounts` (prompt 4.9 client records), linked from Cash flow. Receipts and outstanding balances are tabs under Invoices.
- Follow-ups live inside Tasks, with contacted No/Yes, result and next date.
- The UI computes record counts only, never money totals.
- TanStack Table 8, not 9 (new major with a different API).
- Data is withheld during hydration (`useAfterHydration`) to avoid server/client mismatches.

## Session Notes

- Branches: `beta` (new work) and `main` (reviewed, merged by the owner). Older branches were deleted on 3 December 2026 after being merged into `main`.
- Run: `npm run dev` (port 3100). Demo controls: yellow "Demo data" button in the top bar.
- The website project at `Documents/ice-global-site` was read only.
- An earlier, interrupted session created the initial config, `reference/` and `public/`; they were reviewed and reused.
