# Progress Tracker

Update this file after every meaningful implementation change.
Daily detail is in [`../everyday-report/`](../everyday-report).

Last updated: 3 December 2026.

## At a glance

| Phase | Scope | State |
|---|---|---|
| 0 | Reference review and project setup | Done |
| 1 | Design system and main layout | Done |
| 2 | Core CRM screens | Done |
| 3 | Remaining CRM screens | Done |
| 4 | Integration and review | Done, with the gaps listed below |
| 5 | Owner and client approval of the frontend | **Waiting for the owner** |
| 6 | Backend, database, authentication, deployment | Not started (blocked until approval) |

## Current Phase

- Phase 5, frontend approval. **Do not start Phase 6.**

## Current Goal

- Owner review of `beta`, then merge into `main`.

## Completed

### Build units (`specs/00-build-plan.md`)

- [x] 01 Foundations: tokens, fonts, UI components, component gallery
- [x] 02 Data types, adapter and sample data
- [x] 03 App layout, navigation, role switcher, sign-in screens
- [x] 04 Overview dashboards for each role
- [x] 05 Leads, lead record, contacts, duplicate review
- [x] 06 Follow-ups and appointments
- [x] 07 Applications, documents, CV review
- [x] 08 Inbox and handoffs
- [x] 09 Finance
- [x] 10 Reports and notifications
- [x] 11 Knowledge base, chatbot settings, integrations
- [x] 12 Team and access, audit log, settings, profile
- [x] 13 Responsive checks and handover report (accessibility audit still open, see gaps)
- [x] 14 Separate lead and client management, visa cases, client documents

### Changes requested during owner review

- [x] Resizable columns on the lead board and in all data tables
- [x] App-like layout for phones, foldables and tablets; add to home screen
- [x] Dark mode (light, dark, follow device)
- [x] Visual redesign to remove a generic look
- [x] Overdue leads highlighted in red on the board and table, listed first
- [x] All reports on one page with charts and data tables
- [x] Lead and client management separated, six visa categories, per-client documents
- [x] Repository tidied into `docs/`; daily reports started

## In Progress

- None.

## Next Up (to do)

### Needed from the owner

- [ ] Review `beta` and merge it into `main`
- [ ] Approve or change the new visual style and dark colours
- [ ] Supply the real document checklists and processing stages for each visa category
- [ ] Decide who may view or delete client documents, and how long they are kept
- [ ] Answer the open questions below
- [ ] Approve the frontend (required before any backend work)

### Frontend still open

- [ ] Accessibility: keyboard-only pass, full contrast audit, screen reader, 200% zoom
- [ ] Test on real phones and tablets, including swipe gestures and home-screen install
- [ ] Automated tests
- [ ] Delete documents and upload several files at once
- [ ] Bangla translation (only shell text is separated out)
- [ ] The smaller gaps in the table below

### Phase 6, backend (not started)

- [ ] API behind `CrmDataAdapter`, database and migrations
- [ ] Sign-in, second factor, server-side permissions
- [ ] Real file storage with a trustworthy access log
- [ ] Server rules: reminders, assignment, duplicates, totals and report figures
- [ ] Email, messaging, calendar and accounting integrations
- [ ] Deployment (needs HTTPS for installing on Android)

## Known Gaps (frontend)

| # | Gap | Source |
|---|---|---|
| 1 | Detail drawer overlays from 768px up (bottom sheet below); spec asks for "beside content" at 1400px and wider | spec 4.1, 12 |
| 2 | Only shell strings are in `src/i18n/en.ts`; module text is inline | spec 14 |
| 3 | Table "saved views" not built | spec 3.7 |
| 4 | Date ranges are presets; no custom range picker | spec 3.9 |
| 5 | Phone is one field with the country code typed; no country-code selector | spec 3.5 |
| 6 | Unsaved-change warning covers dialog close and page reload, not in-app navigation from inline forms | spec 3.5 |
| 7 | Accessibility checks not performed (see to-do) | spec 13 |
| 8 | Permission-denied is per module; limited roles get few field-level restrictions | spec 4.3 |
| 9 | Settings, availability, notification preferences and chatbot publish do not persist | by design for the demo |
| 10 | Tables paginate in the browser; the adapter already accepts page, sort and filter parameters | prompt 13 |
| 11 | Report figures such as response time need a server calculation and show "—" | spec 8 |

## Known Issues

- Biome's native program does not start on the development PC (Microsoft Visual C++ runtime missing:
  `vcruntime140.dll`), so `npm run lint` and `npm run check` fail there. Lint has been run with the
  WebAssembly build of Biome 2.6.9 instead. Fix: install the VC++ 2015–2022 x64 runtime.
- The earliest commits group the work by area after it was built; they were not each built on their own.
- The visa checklists and stages in the app are examples, not official requirements.

## Open Questions

Spec section 18 items 1–15 are all unresolved. Additional ones:

| # | Question | What the build does now |
|---|---|---|
| A | Lead stages: the spec's stages, or the prompt's suggested statuses? | Spec stages; list in `src/config/lists.ts` |
| B | Appointment statuses: "Requested / Attended" or "Pending / Completed"? | Spec labels |
| C | Dashboard money: blank "—" or sample figures? | "—" by default, with a "Show demo money figures" switch |
| D | The reference was called a PDF; a Markdown spec with images was supplied. Is there also a PDF? | Built from the Markdown and `docs/spec/reference/` |
| E | The concept permission matrix differs from the role limits (spec 7.1 and 1.2) | Concept shown on the dashboard, marked unconfirmed |
| F | Should converted leads be listed anywhere under Leads? | No; they appear only under Clients |
| G | Demo names look artificial; use realistic invented names? | Obviously fictional names, as the spec asks |

## Architecture Decisions

- Lucide icons instead of Font Awesome: the owner's prompt names Lucide.
- Leads and clients are separate in navigation and workflow. A converted lead keeps its person record, so history carries over (`specs/14-client-management.md`).
- The earlier Students and Work visa clients pages were replaced by visa categories under Clients.
- Added finance pages `/finance/reconciliation` and `/finance/accounts`.
- Follow-ups live inside Tasks, with contacted No/Yes, result and next date.
- The UI computes record counts only, never money totals.
- TanStack Table 8, not 9 (new major with a different API).
- Data is withheld during hydration (`useAfterHydration`) to avoid server/client mismatches.

## Session Notes

- Branches: `beta` (new work) and `main` (reviewed, merged by the owner).
- Run: `npm run dev` (port 3100). Demo controls: yellow "Demo data" button in the top bar.
- The website project at `Documents/ice-global-site` is read only.
