# ICE Global CRM

## Overview

A private staff application for ICE Global that manages leads, students, work-visa
clients, follow-ups, appointments, applications, documents, finance, team and
reporting. It is a standalone application, independent of the public website.
It has a frontend demonstration on mock data and, since 5 December 2026, a backend API that the
same screens can run against.

## Goals

1. Every module in spec section 4.2, plus Students, Work visa clients and Documents, is reachable and interactive.
2. The two CRM concept screens (lead workspace, owner finance and permissions) are recognisably reproduced with the real brand.
3. No network calls to any service, no secrets, no real personal data.
4. `npm run check` (types, lint, production build) passes.
5. Screens depend only on the data adapter, so a real API can replace the mocks.

## Core User Flow

1. Staff signs in (mock) and passes the second factor (mock).
2. Overview shows the numbers and the work that needs attention for their role.
3. A new enquiry appears as a lead with a source and (ideally) a named owner.
4. The counsellor reviews the profile, records follow-ups and books a consultation.
5. A qualified lead becomes an application (service case) with documents and milestones.
6. Finance records invoices, payments, receipts and expenses against it.
7. Owners review reports, access and the audit log.

## Features

- **Work:** overview, leads (board/table/detail), contacts and duplicates, students, work-visa clients, inbox, handoffs, tasks and follow-ups, appointments, applications, documents.
- **Finance:** cash flow, invoices and receipts, payments, expenses, reconciliation view, client accounts.
- **Insight:** reports.
- **AI and channels:** knowledge base, chatbot settings, integrations and logs (display and configuration UI only).
- **Admin:** team and access, audit log, settings, notifications, profile, auth screens.

## Leads and clients (owner change, 3 December 2026)

Leads are lightweight enquiries. Clients have started working with us and have a full workspace with visa cases and documents. Conversion is an explicit step. See `specs/14-client-management.md`.

## Scope

### In Scope
- Frontend UI/UX, typed mock data, in-memory interactions, responsive layouts, accessibility basics.

- Backend (`backend/`): database, authentication, permissions, API, file storage, finance rules.

- Client portal (owner request, 7 December 2026): clients sign in with their own email and
  password to see each application's milestones (step reached, dates, plain explanation). Staff
  give access from the client's page and preview exactly what the client sees. Read only, no
  documents, money or notes. Pages under `/portal` in the same frontend.

### Out of Scope (until the owner asks)
- Deployment, third-party connectors, background jobs.
- Business rules nobody has decided: lead scoring, eligibility, automatic assignment, merging
  duplicates, forecasting.
- The public website and its chat widget. Client uploads, messages or payments through the
  portal. Accounting ledger.

## Success Criteria

1. Acceptance checklist in spec section 17 is met or each miss is recorded in the progress tracker.
2. Owner reviews the demo and the backend.

## Requirement sources and precedence

1. Owner's master prompt (3 December 2026) — scope, stack, priorities.
2. `docs/spec/ICE_Global_CRM_Frontend_UI_UX_Spec.md` — UI/UX, navigation, modules. (The prompt calls it a PDF; the file supplied is Markdown with images in `docs/spec/reference/`.)
3. `docs/methodology/guide.md` — how this project is organised.

Conflicts between 1 and 2 are listed in `progress-tracker.md`.
