# Architecture Context

## Stack (pinned in package.json / lockfile)

| Layer | Technology | Role |
|---|---|---|
| Runtime | Node.js 26 (`.nvmrc`, `engines`) | Same as the website |
| Framework | Next.js 16.4.6, React 19.3.0 (App Router) | Application |
| Language | TypeScript 5.9 strict | All code |
| Styling | Tailwind CSS 4.3.5 + CSS variables | `src/styles/tokens.css` |
| UI primitives | radix-ui 1.8.1 | Accessible dialog, menu, tabs, tooltip |
| Icons | lucide-react 1.87.0 | Owner's choice (overrides spec's Font Awesome) |
| Forms | react-hook-form 7.92.0 + zod 4.6.7 | Validation |
| Tables | @tanstack/react-table 8.21.3 | v8 chosen: v9 is a new major with a changed API |
| Server state | @tanstack/react-query 5 | Loading/error/caching over the adapter |
| Charts | recharts 3.11.3 | Maintained, React 19 compatible, SVG |
| Drag and drop | Native HTML5 + "Move to…" menu | No library needed |
| Dates | Native inputs + `Intl` (Asia/Dhaka) | No library needed |
| Lint/format | Biome 2.6.9 | Same as website |
| Backend (`backend/`) | NestJS 12, Drizzle ORM, PostgreSQL (PGlite locally) | Separate packages and lockfile |
| Hosting (not done yet) | Render, Supabase, Vercel | Portable to Hostinger |

## System Boundaries

- `src/app/` — routes only; each page renders a feature view.
- `src/features/<module>/` — module views and module-only components.
- `src/components/ui/` — reusable presentational primitives; no data access.
- `src/components/shell/` — sidebar, top bar, access guard, search, notifications.
- `src/config/` — navigation, roles, configurable lists, environment configuration.
- `src/data/types/` — frontend data shapes (not an API contract).
- `src/data/adapter/` — the `CrmDataAdapter` interface.
- `src/data/mock/` — the only code that knows about fixtures. Records are in `dummy.json`.
- `src/data/index.ts` — the single place an implementation is chosen.
- `src/i18n/` — shell and common strings.

## Backend

- `backend/` is independently deployable; it shares no code at run time with the frontend.
- Field names and list/page shapes follow `src/data/types` and `src/data/adapter`.
- Authorisation is enforced on the server by module, action and record scope (`backend/src/access`).
- Plain PostgreSQL with SQL migrations; files in Supabase Storage or on disk.
- Staff photos are the exception: a 256px JPG made in the browser, kept as a data URL in `users.photo` and set
  only by its owner (`POST /auth/photo`, 80,000 characters at most).
- Config lists exist in both apps (`src/config`, `backend/src/config`); change them together.
- Layout, routes, rules and gaps: `backend/README.md`.

## Data modes (frontend)

- No `NEXT_PUBLIC_API_BASE_URL`: demonstration, `src/data/mock/`.
- Set: `src/data/api/` (session, adapter, actions) talks to the backend; `SessionGate` requires
  sign-in and the role comes from the account.
- `src/data/index.ts` chooses. Multi-record work goes through `crm.actions`.

## Storage Model (demonstration)

- All records live in browser memory. **A reload resets everything.** Nothing is persisted.
- Role access: defaults in `backend/src/access/policy.ts` (mirrored in `src/config/roles.ts`);
  the owner's changes are stored in the `settings` table (`role-access`) and enforced by the
  server. The screens read the signed-in person's access from `/auth/me` to match.
- Secrets live only in server environment settings. The Configuration page reports whether each is
  set and never receives a value.
- `localStorage` holds demo preferences only (role, sidebar state, table density, board and table column widths, theme, text size).

## Auth and Access Model (demonstration)

- None; connected mode uses the backend's. Auth screens accept any well-formed input; nothing is verified or stored.
- The role switcher and navigation matrix (`src/config/roles.ts`) only change what the mock UI shows.
  Real authorisation must be enforced server-side by module, action and record scope.

## Adapter contract the backend follows

- Each adapter resource maps to a REST collection with list/get/create/update.
- Lists take `{ search, filters, sort, page, pageSize }` and return `{ items, total, page, pageSize }`.
- Errors surface as a rejected promise with a user-safe message.
- Money is `{ amount, currency }`; timestamps are ISO 8601 UTC, shown in Asia/Dhaka.
- Totals, rates, scores and permissions are computed by the server, never by the UI.
- `NEXT_PUBLIC_API_BASE_URL` is reserved in `src/config/env.ts`; unused today.

## Leads, clients, cases

- `Lead` is also the person record. A converted lead has `clientId`; lead screens exclude it.
- `Client` 1..n `ServiceCase`; each case reads its checklist and stages from its own `VisaType`.
- `CrmDocument` belongs to a person and, once a client, to a case and optionally a requirement. Replacing adds a version; nothing is overwritten.
- Reminders are derived on screen (`features/clients/model.ts`). A server must own them later, with the document access log.

## AI replies

- `backend/src/ai/`: settings in the `settings` table (key `ai-replies`, hidden from the general
  settings routes); the API key is encrypted with `ENCRYPTION_KEY` and never returned.
- After a customer message is saved, `MessagingService` calls `AiService.schedule`. It waits a few
  seconds (one answer per burst), then replies only if: the feature is on, the conversation's
  `aiState` is active, the office is closed (or mode "always"), the daily limits are not reached,
  and no person or AI has answered the latest message. It looks again just before sending.
- A person's reply (Inbox, or typed on the Facebook/Instagram page) sets `aiState` to paused. The AI
  returns on "Return to AI", or after `resumeAfterHours` since the last staff message.
- A provider refusal is sorted into credit, key, model or other. Credit, key and model problems stop
  the AI at once, alert the owner and operations, and are cleared by a successful "Try again" or a new
  key. Three other failures in a row also stop it. While stopped (or over a limit) customers get the
  fixed office-closed message, once per conversation per 12 hours, with no provider call.
- AI answers carry `author = "ai"` and `authorName = "AI assistant"` (the fixed message:
  "Automatic reply"). They never clear `needs_reply`: a counsellor still follows up.
- Providers: Anthropic (Claude) and Google (Gemini), by plain `fetch`. Fixed safety rules come before
  the owner's own instructions and cannot be removed.

## WhatsApp numbers, Facebook pages and Instagram accounts

- Instagram direct messages use the Messenger Platform (webhook object `instagram`, the linked
  Page's access token), so they share the Meta app, webhook, accounts table and staff rules.

- Each number or page is a row in `channel_accounts` with its own access key (encrypted with
  `ENCRYPTION_KEY`, never returned) and `member_ids`. Conversations carry `account_id`.
- Inbox visibility: counsellors see conversations on their numbers and pages (plus website chat by
  the person-record rule); owner and operations see all. Replies are refused from a number the
  person is not given, and go out with that number's own key.
- Only owner and system administrator change numbers, keys and staff; every change is audited. The
  Meta app secret and verify token can come from server settings (wins) or the same screen
  (encrypted in `settings`, hidden from the general settings route).

## Client portal

- Clients have their own accounts (`portal_accounts`) and sessions (`portal_sessions`), never
  rows in `users`. A portal token is an opaque `session.secret` checked against the database;
  it is not a staff token, so every staff route refuses it, and staff tokens mean nothing on
  `/portal/*`.
- A client only ever reaches `GET /portal/me`, built from their own client id by
  `backend/src/portal/portal.view.ts`. That function lists what may be shown (name, counsellor,
  each application's title, status, stage and milestones with dates). Anything not in it is
  never sent.
- Staff routes `/clients/:id/portal` (status and preview, link, disable) follow the clients
  module's permission and record scope. The preview is the same function's output, drawn by the
  same component (`src/features/portal/progress.tsx`) as the client's page.
- No email service: staff get a one-time link (7 days) to pass on; it also serves as password
  reset. Passwords at least 10 characters; 5 failures lock the account for 15 minutes.
- Frontend pages `/portal`, `/portal/sign-in`, `/portal/set-password` sit outside the staff
  shell and keep their session under a different storage key.

## Invariants

1. Screens import `@/data` hooks only — never fixtures.
2. The frontend's only network requests are to the backend, and only in connected mode.
3. No secrets, service keys or real personal data in the repository.
4. No success message before the adapter resolves.
5. Posted financial records have no edit or delete — only Correct / Reverse.
6. The audit log is read-only.
7. Only three assessment outcomes exist; AI content is always labelled.
8. Stage and status names come from `src/config`, not from component literals.
