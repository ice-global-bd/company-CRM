# ICE Global CRM — Frontend milestone 1 report

3 December 2026 · Frontend only, mock data. Nothing is saved permanently: a reload resets everything.

## Screens built

| Area | Routes |
|---|---|
| Overview (role variants, owner finance and permissions) | `/` |
| Leads, lead record, contacts, duplicate review | `/leads`, `/leads/[id]`, `/contacts`, `/contacts/duplicates` |
| Students and work visa clients | `/students`, `/work-clients` and `[id]` |
| Inbox and handoffs | `/inbox`, `/handoffs` |
| Follow-ups and appointments | `/tasks`, `/appointments` |
| Applications and documents (with CV review) | `/applications`, `/documents` and `[id]` |
| Finance | `/finance`, `/finance/invoices`, `/payments`, `/expenses`, `/reconciliation`, `/accounts` |
| Reports | `/reports`, `/reports/[slug]` (10 reports) |
| AI and channels | `/knowledge`, `/chatbot`, `/integrations` |
| Admin | `/admin/team`, `/admin/team/[id]`, `/admin/audit`, `/admin/settings` |
| Personal | `/notifications`, `/profile` |
| Sign-in screens | `/sign-in`, `/sign-in/verify`, `/recover`, `/session-expired`, `/no-access` |
| Development | `/dev/components` |

## What is mock only

Sign-in, second factor, role switching and permissions; saving of any kind; sending messages;
calendar confirmation (a button simulates it); duplicate matching and merge; AI summaries and
assessments (fixed text); uploads, previews and downloads; exports; notifications; integrations,
API keys (fake value) and logs; finance totals (fixed illustrative figures, off by default).

## Verification performed

| Check | Result |
|---|---|
| Type check | Passes |
| Production build | Passes |
| Lint | WebAssembly Biome: only the Tailwind parse notice (see tracker); native `npm run lint` cannot start on this PC |
| 41 routes at 360, 768, 1024, 1366, 1920 px | Found sideways scroll on the leads board and the 360 px overview; both fixed. Overview and leads re-checked at 360 px after the fix; the full 41-route sweep was not repeated after the last edits |
| Console errors | One hydration error found and fixed; none in later sweeps and flows |
| Flows (scripted in the browser) | Add lead validation and duplicate hint; create lead; close as lost needs a reason; follow-up contacted rule and next-follow-up prompt; booking overlap flagged and blocked; inbox reply; own-expense approval disabled; study profile edit; counselling record; board search; forced error and empty states; search palette |
| Roles | Overview and finance access loaded for all seven roles |
| Not performed | Items in gap 7, real-device testing, other browsers, automated tests |

## Acceptance checklist (spec 17)

| Item | State |
|---|---|
| Every route in 4.2 exists and is reachable for the right roles | Met |
| Two concept screens recognisably reproduced | Built; needs the owner's visual approval |
| Board, drawer, inbox, handoffs, assessment, CV review interactions | Built; board, inbox exercised; drag and drop, handoff actions and CV review not scripted |
| Loading, empty, error, no-permission states | Shared components used on data screens; sampled, not checked screen by screen |
| 360–1920 without horizontal scroll | See verification table |
| Keyboard-only and AA contrast | Not verified |
| No network calls, secrets, real data or invented business facts | No API calls or secrets; data is fictional. Google Fonts are fetched at build time and self-hosted |
| Type check, lint, build | Type check and build pass; lint see above |
| Short report | This file |

## Needed for backend integration (Phase 6, not started)

1. Implement `CrmDataAdapter` (`src/data/adapter`) against the API and select it in `src/data/index.ts`.
2. Move search, sort, filter and pagination to the server using `ListQuery` and `Page`.
3. Authentication, sessions, second factor; server-side permissions by module, action and record scope.
4. Server logic: stage history, activities, audit log (the UI currently writes a few entries itself), deduplication, assignment, reminders, invoice balances, financial totals and report rates.
5. File storage with access logging; calendar, messaging and accounting integrations.
6. Decide the open questions in `progress-tracker.md` before designing the schema, especially stages and permissions.
7. Deployment (Vercel, Render, Supabase) and environment variables; nothing is deployed.

## Suggested demo path

Overview → turn on demo money figures → Leads board (move a card, open the drawer) → a student profile →
Tasks (record a result) → Appointments (overlap warning) → Inbox (take over, confirm AI summary) →
Cash flow and Invoices → switch role to Counsellor.
