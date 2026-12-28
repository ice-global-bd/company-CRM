# Maintenance guide

For whoever adds to, changes or looks after the CRM. Staff instructions are inside the CRM
(**How to use**, `/guide`); this guide is the technical side. The overview, diagrams and run
commands are in the [README](../README.md); server details are in [`backend/README.md`](../backend/README.md).

## 1. The shape of the project

| Part | Where | Notes |
|---|---|---|
| Screens (Next.js) | `src/` | Run with `npm run dev` (sample data) or `npm run dev:live` (server) |
| Server (NestJS) | `backend/` | Its own `package.json`; `npm run dev` inside `backend/` |
| Database tables | `backend/src/database/schema.ts` | Changes become migrations in `backend/drizzle/` |
| Who may open what | `src/config/roles.ts` **and** `backend/src/access/policy.ts` | Defaults must match in both |
| Menu and page tabs | `src/config/nav.ts` | `navGroups` lists pages; `navSections` groups them |
| Lists (stages, destinations, …) | `src/config/lists.ts` and `backend/src/config/lists.ts` | Keep in step |
| Sample data | `src/data/mock/dummy.json` | Only used by the demonstration |
| Staff guide text | `src/features/guide/content.ts` | Update when a screen changes |
| Project context | `context/` | Read first; update after meaningful changes |

The screens never talk to the database. They call the server, which checks permissions on every
request. Hiding a button on screen is not security; the server's check is.

## 2. Daily commands

```powershell
npm install
npm run dev            # demonstration on http://localhost:3100
npx tsc --noEmit       # type check
npm run build          # production build
```

```powershell
cd backend
npm install
npm run dev            # server on http://localhost:4100, documentation at /api/docs
npm test               # automated tests (all must pass before a change is released)
```

On the development PC native Biome does not start (missing Visual C++ runtime); install the
Microsoft Visual C++ Redistributable to use `npm run lint`.

## 3. Common changes, step by step

### Add an option to a list (destination, service, lead source…)

1. Add it to `src/config/lists.ts`.
2. If the server checks that list, add it to `backend/src/config/lists.ts` too.
3. Type check and run the server tests.

### Add a field to a record (for example "passport number" on a client)

1. `backend/src/database/schema.ts`: add the column to the table.
2. `cd backend && npx drizzle-kit generate --name short_description` makes the migration in
   `backend/drizzle/`. Read the SQL; it must only add, never drop data.
3. Add the field to the request classes in `backend/src/resources/definitions/*.dto.ts`, with a
   validation decorator (`OptText`, `Choice`, …). Fields not listed there are refused.
4. Add it to the type in `src/data/types/index.ts`.
5. Show it in the form and detail screen under `src/features/…`.
6. Add sample values to `src/data/mock/dummy.json` if the demonstration should show it.
7. Add or extend a test in `backend/test/`.

Migrations run automatically when the server starts (`DB_AUTO_MIGRATE=true`).

### Add a page

1. Create `src/app/(crm)/<path>/page.tsx` that renders a component from `src/features/<area>/`.
2. Add it to `navGroups` in `src/config/nav.ts` with the module that guards it.
3. To show it as a tab inside an existing section, add its address to that section's `hrefs`.
4. Add a topic to `src/features/guide/content.ts` explaining how to use it.

### Add a new kind of record the server stores

1. Table in `schema.ts`, then a migration (as above). New tables need row level security: add
   `ALTER TABLE "<name>" ENABLE ROW LEVEL SECURITY;` to the migration.
2. A resource definition in `backend/src/resources/definitions/` (path, table, module, request
   classes, search, sort, scope). List it in the export at the bottom of that file.
3. Add the name to `src/data/api/adapter.ts` and the type to `src/data/types/index.ts`.

### Change who may open what

- **For one installation:** the owner uses *Configuration → Role access* in the CRM. Saved in the
  `settings` table (`role-access`), applied by the server at once, recorded in the audit log.
- **To change the defaults for everyone:** edit the matrix in both `backend/src/access/policy.ts`
  and `src/config/roles.ts` (same order of roles), and what "limited" allows in `policy.ts`.
  Cells listed in `lockedAccess` can never be changed from the screen; keep both lists equal.

### Add a connection to an outside service

1. Add the settings to `backend/src/config/env.ts` and explain each in `backend/.env.example`.
2. Write the connector under `backend/src/<service>/`. Keys stay on the server; never send them to
   the browser. Keep them in server settings, not the database. The one exception is WhatsApp and
   Messenger keys (one per number or page, entered by the owner): they are stored encrypted with
   `ENCRYPTION_KEY` in `channel_accounts` and only their last four characters are returned.
3. Report it in `backend/src/system/config.controller.ts` (`secrets` shows only *set / not set*)
   and add it to the `services` list in `src/features/admin/configuration.tsx`.
4. Test it against a pretend server, as `backend/test/messaging.test.ts` does for Meta.

### Update the pictures in the How to use guide

The guide shows real screenshots with numbered boxes. They are taken from the demonstration by
`scripts/guide-screenshots.mjs`, which also measures where each box goes.

1. `npm run build`, then `npm run start` (port 3100) in one window.
2. `npm run guide:pictures` in another. It uses Edge or Chrome in the background with its own
   empty profile (set `BROWSER_PATH` if neither is found).
3. It writes `public/guide/*.jpg` and `src/features/guide/shots.json`. If a button was renamed,
   it stops and names the marker it could not find: change the `text` or `css` in the script.

To retake only some pictures, name them: `npm run guide:pictures -- client inbox`; the others
are kept as they are.

To add a picture: add an entry to `shots` in the script (page, optional clicks, markers with a
short instruction each), run it, then set `shot: "<id>"` on the topic in `content.ts`.

### Document categories

- Ready-made categories are `documentGroups` in `src/config/visa.ts`; add or rename them there.
- Staff can create their own while uploading. There is no separate table: a new category is
  simply saved on the document, and `GET /documents/categories` lists every name in use so
  everyone is offered it.
- To merge two names (for example "Payments" into "Payment"), change the category on the
  documents through *Edit details*.
- *Download as zip* is built in the browser (`src/lib/zip.ts`, no extra package). Each file
  is fetched through the normal file route, so every file is still logged.

### Client portal

- What clients see is built in `backend/src/portal/portal.view.ts`, with a copy for the
  demonstration in `src/features/portal/build.ts`; keep the two in step. To show something new,
  add it there and to `PortalView` in `src/data/types/index.ts`, then draw it in
  `src/features/portal/progress.tsx`. Never add notes, documents or money without the owner's
  agreement: clients see this page.
- The sentence explaining each step is in `explained` in `progress.tsx`. A new stage name with
  no sentence gets a general one; add a sentence when you add a stage.
- Staff preview the page from the client's **Client portal** tab; it uses the same component.
- Client pages are under `src/app/portal/`; they do not use the staff menu or sign-in.

### WhatsApp numbers, Facebook pages and Instagram accounts

- Added, keyed, paused and given to staff on *Configuration → Messaging channels* (owner and
  system administrator). Code: `backend/src/messaging/channels.*.ts`, screen
  `src/features/admin/channels.tsx`.
- Who sees a conversation: `onMyChannels` in `backend/src/resources/definitions/work.ts`. Owner and
  operations see all (`seesAllChannels` in `channels.service.ts`).
- If a key expires, Meta refuses replies and the conversation says so: use *Replace key*.

### AI replies

- Code: `backend/src/ai/` (rules and provider calls), `src/features/admin/ai-replies.tsx` (screen).
- The fixed safety rules are in `rules()` in `ai.service.ts`; the owner's extra instructions are added
  after them. To support another provider, add it to `generate()` and `classify()`.
- Costs money per answer: keep the default "only when the office is closed" and the daily limits.
- If the AI stops, *Configuration → AI replies* says why. Credit: add credit with the provider, then
  *Try again*. Changing `ENCRYPTION_KEY` makes the saved AI key unreadable (enter it again).

### Change wording

Most text is in the component that shows it. Money words are in `src/features/finance/words.tsx`.
Shell text (menu, top bar) is in `src/i18n/en.ts`. Write rem sizes (`text-[0.8125rem]`), never
`px`, so the text size setting applies.

## 4. Releasing a change

1. Work on the `beta` branch only; commit and push there.
2. Before pushing: `npx tsc --noEmit`, `npm run build`, and `npm test` in `backend/` all pass.
3. Update `context/progress-tracker.md` and the day's file in `everyday-report/`.
4. The owner reviews `beta` and merges it into `main`. Production is deployed from `main`.
5. Never push to `main` directly, and never commit `.env` or any key.

## 5. Settings and secrets

Every server setting is described in `backend/.env.example`. In production they are set on the host
(Render: the service's *Environment* page), never in the repository. *Configuration → Connections &
keys* shows which are present.

| Setting | If it is wrong or missing |
|---|---|
| `DATABASE_URL` | Production refuses to start |
| `JWT_SECRET` | Production refuses to start; changing it signs everyone out |
| `ENCRYPTION_KEY` | Production refuses to start; changing it breaks existing second factors and saved WhatsApp/Messenger keys (enter them again) |
| `SUPABASE_*` | Files go to the server disk, which Render erases on restart |
| `CORS_ORIGINS` | The screens cannot reach the server from their web address |
| `META_APP_SECRET`, `META_VERIFY_TOKEN` | Optional: can be entered on *Configuration → Messaging channels* instead. Without either, no message arrives |
| `NEXT_PUBLIC_API_BASE_URL` (screens) | Empty runs the demonstration instead of the real CRM |

If a secret may have leaked: create a new one at the service, cancel the old one, update the host
setting and restart.

## 6. Looking after a live system

- **Weekly:** Configuration status; Integrations → Failures; Team & access (leavers suspended);
  knowledge base reviews; audit log for access changes.
- **Backups:** the database and files are in Supabase. Check the plan's backup coverage before
  real client data is entered, and keep an exported copy on a schedule.
- **Server log:** Render → the service → *Logs*. Message contents and passwords are never logged.
- **Health:** `GET /api/v1/health`, or *Configuration → System → Check the server now*.
- **Moving host** (for example a Hostinger VPS): see `backend/README.md`. The database is plain
  PostgreSQL and moves with `pg_dump` / `pg_restore`.

## 7. When something breaks

| Symptom | Look at |
|---|---|
| Screens show "server cannot be reached" | Server running? `NEXT_PUBLIC_API_BASE_URL` and `CORS_ORIGINS` match? |
| 401 everywhere after a deploy | `JWT_SECRET` changed: everyone signs in again |
| 403 for a role that should have access | *Configuration → Role access* changes, then the defaults in `policy.ts` |
| Migration error on start | The newest file in `backend/drizzle/`; never edit a migration that already ran |
| WhatsApp/Messenger messages missing | Connections status, Meta webhook address and verify token, server log for 401 (signature) |
| A page crashes | Browser console; then `npx tsc --noEmit` and the component named in the error |
