# Progress Tracker

Update this file after every meaningful implementation change.
Daily detail is in [`../everyday-report/`](../everyday-report).

Last updated: 5 December 2026.

## At a glance

| Phase | Scope | State |
|---|---|---|
| 0 | Reference review and project setup | Done |
| 1 | Design system and main layout | Done |
| 2 | Core CRM screens | Done |
| 3 | Remaining CRM screens | Done |
| 4 | Integration and review | Done, with the gaps listed below |
| 5 | Owner and client approval of the frontend | Not recorded; owner asked for the backend on 5 December |
| 6a | Backend, database, authentication, API | **Built, waiting for owner review** |
| 6b | Connect the frontend to the backend | **Done on this computer, waiting for owner review** |
| 6c | Deployment and outside services | Not started; needs the owner's accounts and keys |

## Current Phase

- Phase 6. The screens run against the backend (`npm run dev:live`) or on sample data (`npm run dev`).

## Current Goal

- Owner review of `beta`, then deployment.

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
- [x] 15 Backend API: 149 operations, 22 automated tests (`specs/15-backend.md`)

### Changes requested during owner review

- [x] Resizable columns on the lead board and in all data tables
- [x] App-like layout for phones, foldables and tablets; add to home screen
- [x] Dark mode (light, dark, follow device)
- [x] Visual redesign to remove a generic look
- [x] Overdue leads highlighted in red on the board and table, listed first
- [x] All reports on one page with charts and data tables
- [x] Lead and client management separated, six visa categories, per-client documents
- [x] Money screens rewritten in everyday words, with a word list on each (`features/finance/words.tsx`)
- [x] Presentation sample data in `src/data/mock/dummy.json` (86 leads, 28 clients, 32 visa cases,
  177 documents, money across seven months); demonstration money totals are added up from it
- [x] Repository tidied into `docs/`; daily reports started
- [x] How to use guide (`/guide`, 48 topics, 16 annotated screenshots on 18 topics), maintenance guide (`docs/maintenance-guide.md`) and
  Configuration page (role access saved and enforced by the server, connection status, website
  keys, system status) (6 December 2026): approved and committed 7 December 2026
- [x] Simpler layout and a text size control (6 December 2026): approved and committed 7 December 2026. Menu reduced to sections with page tabs, overview reordered,
  lead filters folded, text size 80–160%
- [x] Document categories and zip download (7 December 2026). Upload and Edit details offer
  ready-made categories (Personal, University, Payment, …) plus any staff have created, and
  "+ New category…". Category shown on each file. "Download all as zip" on a client's Documents
  tab (renamed "Checklist & files") and "Download as zip" for ticked files on the All client files page (renamed from "Documents"); folders per category.
  New route `GET /documents/categories`; category limited to 60 characters.
- [x] Several WhatsApp numbers and Facebook pages, each with its own staff (7 December 2026,
  waiting for the owner's check). *Configuration → WhatsApp & Messenger*: add a number or page
  with its access key (checked with Meta, stored encrypted, never shown), choose staff, pause,
  replace key; Meta app secret and verify token can be entered there. Counsellors see and answer
  only their numbers' conversations. Migration `0004_channel_accounts.sql`; the per-number server
  settings `WHATSAPP_*` and `MESSENGER_*` are gone. 5 new server tests (53 in all).
- [x] AI replies (28 December 2026, waiting for the owner's check): *Configuration → AI replies*. Anthropic or
  Gemini key (encrypted, write-only); answers only when the office is closed (or "any time"), never
  while a person is handling the conversation; daily limits; hands over to a person on request;
  free fixed message and an owner alert when credit runs out. 69 server tests. Tried with a real free Gemini key on 29 December 2026
  (`GEMINI_API_KEY`, testing only); replace it with the paid key before real clients are answered.
- [x] Theme made consistent (28 December 2026): styled dropdown lists (`appearance: base-select`), own date/time picker (`date-field.tsx`), notices without stripes, rounded calendar blocks and switches, text minimum 13 px. Audit of 30 pages clean apart from stat cells that sit inside a rounded panel.
- [x] Page slide (28 December 2026): Apple-style slide between pages (View Transitions, 0.6 s); sidebar
  and bars stay still; page tabs and reduced-motion users do not slide.
- [x] Progress feedback (28 December 2026, waiting for the owner's check): "Today's work" card on the
  Overview (tasks done today of those done plus still due, animated bar, short message), progress
  bars fill in, a pop on success ticks, toasts slide in, "Done. Nice work!" when a task is finished.
  No points, streaks, leaderboards or sound on purpose. Reduced-motion setting turns motion off.
- [x] ICE Global theme applied (28 December 2026, waiting for the owner's check): Albert Sans,
  light-blue page, floating frosted top bar, navy page-title panels, white cards with soft shadow,
  12px buttons and fields, gold main action. Sidebar, dark theme, overdue red and Bangla font kept.
  Not done: swapping the sidebar for a top menu, raising every 13px text to 14px.
- [x] Website consultation bookings reach the CRM (11 December 2026, waiting for the owner's
  check): `PUT /integration/bookings/:reference` (key scope `booking:write`), migration
  `0005_website_bookings.sql`. One way: such appointments are changed in the website admin.
  The website still has to send them (`website-booking-integration.md`). 57 server tests.
- [x] Instagram direct messages (9 December 2026, waiting for the owner's check): added like a
  Facebook page on *Configuration → Messaging channels* (renamed from "WhatsApp & Messenger"),
  with staff per account; receives messages and photos, sends replies, read receipts, deleted
  messages hidden. Fixed: Messenger photos and files were never saved. 56 server tests. No
  database change.
- [x] Client portal (7 December 2026, waiting for the owner's check). Clients sign in with email
  and password at `/portal` and see each application's milestones, dates and a plain sentence
  about the current step; nothing else. Staff: **Client portal** tab on the client's page (give
  access, new password link, turn off, preview as phone or computer). Separate tables
  `portal_accounts` and `portal_sessions` (migration `0003_client_portal.sql`); client
  sessions are refused by every staff route. 5 new server tests.

## In Progress

- None.

## Next Up (to do)

### Needed from the owner

- [ ] Review `beta` and merge it into `main`
- [ ] Approve or change the new visual style and dark colours
- [ ] Supply the real document checklists and processing stages for each visa category
- [ ] Decide who may view or delete client documents, and how long they are kept
- [ ] Answer the open questions below
- [ ] Confirm the four backend assumptions in `specs/15-backend.md`
- [ ] Create the Supabase and Render accounts and supply keys (see `backend/README.md`)
- [ ] Say which email, messaging, calendar, AI and accounting services to connect

### Frontend still open

- [ ] Accessibility: keyboard-only pass, full contrast audit, screen reader, 200% zoom
- [ ] Test on real phones and tablets, including swipe gestures and home-screen install
- [ ] Automated tests
- [ ] Delete documents and upload several files at once
- [ ] Bangla translation (only shell text is separated out)
- [ ] The smaller gaps in the table below

### Phase 6, backend

- [x] API following `CrmDataAdapter`, database and migrations
- [x] Sign-in, second factor, server-side permissions
- [x] File storage with an append-only access log (disk tested; Supabase Storage untried)
- [x] Server rules for documents, finance, duplicates, reminders and report counts
- [x] Website and chatbot routes with API keys
- [x] Frontend connected to the API, with real sign-in, invitations and second factor
- [ ] Save settings, chatbot settings, notification preferences, availability, duplicate decisions
- [ ] Server-side paging on screens (they read whole collections)
- [ ] Try against a real PostgreSQL / Supabase project
- [ ] Deploy (needs HTTPS for installing on Android)
- [x] WhatsApp and Messenger connectors (webhook, signed, saves messages and files, sends replies inside 24 hours); tested against a pretend Meta server
- [ ] Try the WhatsApp and Messenger connectors with real Meta keys (needs the owner's Meta app, token and an online server)
- [ ] Connectors: email, calendar, AI and CV reading, accounting
- [ ] Gaps listed at the end of `backend/README.md`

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
| C | Is a money forecast wanted, and by what rule? | The demonstration shows an illustrative figure; the backend shows "—" |
| D | The reference was called a PDF; a Markdown spec with images was supplied. Is there also a PDF? | Built from the Markdown and `docs/spec/reference/` |
| E | The concept permission matrix differs from the role limits (spec 7.1 and 1.2) | Concept shown on the dashboard, marked unconfirmed |
| F | Should converted leads be listed anywhere under Leads? | No; they appear only under Clients |
| G | Spec asks for obviously fictional demo data | Owner asked for a realistic showcase: invented names, `example.com` addresses, `1X00` phone numbers, the yellow "Demo data" label |

## Architecture Decisions

- Backend in `backend/` with its own lockfile; Drizzle ORM and plain SQL migrations.
- Embedded PostgreSQL (PGlite) for development and tests, as this PC has no database server.
- Own sign-in (no paid or provider-specific service), so hosting can move.
- Row level security is on for every table so Supabase's own web API exposes nothing.
- No delete routes anywhere.

- Lucide icons instead of Font Awesome: the owner's prompt names Lucide.
- Leads and clients are separate in navigation and workflow. A converted lead keeps its person record, so history carries over (`specs/14-client-management.md`).
- The earlier Students and Work visa clients pages were replaced by visa categories under Clients.
- Added finance pages `/finance/reconciliation` and `/finance/accounts`.
- Follow-ups live inside Tasks, with contacted No/Yes, result and next date.
- The UI computes record counts only, never money totals.
- TanStack Table 8, not 9 (new major with a different API).
- Data is withheld during hydration (`useAfterHydration`) to avoid server/client mismatches.

## Session Notes

- Local test login (owner request): `npm run dev:admin` in `backend/`. Embedded database only;
  switch it off with `npm run owner:create` before any real records.
- In development the backend accepts connections from this computer only.

- Backend: `cd backend`, `npm run dev` (port 4100), `npm test`.
- Connected screens: `npm run dev:live` (port 3100).
- Native Biome does not start on this PC; the WebAssembly build also cannot read parameter
  decorators, so backend files that use them were not linted. Type check covers them.

- Branches: `beta` (new work) and `main` (reviewed, merged by the owner).
- Run: `npm run dev` (port 3100). Demo controls: yellow "Demo data" button in the top bar.
- The website project at `Documents/ice-global-site` is read only.
- [x] Reports page reworked (28 December 2026): line, donut, pie, dial, pipeline and bar charts, animated; plain SVG.
- [x] Money overview reworked (28 December 2026): headline cards, money in/out columns, "where the money went" steps, dial, donut and pie.
- [x] Ease-of-work redesign (28 December 2026, waiting for the owner's check): one type scale, colour only where action is needed, one gold button per page or dialog, "Next up" task, clickable rows, gliding navy switches, solid status colours and dropdown choice. Rules in `ui-context.md`.
- [x] Staff profile photo (28 December 2026): add, change, remove (JPG, PNG); migration `0006_staff_photo.sql`.
- [x] Modern pass on the other pages (28 December 2026): separate figure tiles, pill tabs, quieter tables, avatars in lists, ring for the day's work, inbox list and empty state.
- [x] Gliding highlight on the Reports and How to use section rows (29 December 2026): `JumpLinks`; follows scrolling.
- [x] Bold colours for stages, sources and consent on every page (29 December 2026, waiting for the owner's check): `config/colors.ts`; overdue cards are white with a red frame.
- [x] Tags aligned in every table and phone card, new priority colours (29 December 2026, waiting for the owner's check).
- [x] One smooth open and close motion for every menu, panel, dialog and fold-out (29 December 2026, waiting for the owner's check): `overlay-motion.css`.
- [x] Inbox redesigned in the manner of Apple's Messages (29 December 2026, waiting for the owner's check): `inbox.tsx`, `inbox.css`.
- [x] Adding a number, page or Instagram account subscribes it to the Meta app; tested with 3 numbers, 3 pages, 1 Instagram (29 December 2026, not yet tried with real Meta keys).
- [x] Profile page redesigned, with drag and drop for the photo (29 December 2026, waiting for the owner's check).
