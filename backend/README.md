# ICE Global CRM: backend

REST API for the CRM. NestJS 12, TypeScript, PostgreSQL through Drizzle ORM. It is a separate
application with its own packages and lockfile, and can be deployed on its own.

The frontend uses it when started with `npm run dev:live` in the repository root (see the root
`README.md`).

## Run on your own computer

Needs Node.js 26. No database installation is needed: with `DATABASE_URL` empty an embedded
PostgreSQL ([PGlite](https://pglite.dev)) stores data in `backend/.data`.

```powershell
cd backend
```

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

Fill in `OWNER_NAME`, `OWNER_EMAIL`, `OWNER_PASSWORD` (12 characters or more), `JWT_SECRET` and
`ENCRYPTION_KEY` in `.env`. To make a random secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the first account (with the server stopped), then start the server:

```powershell
npm run owner:create
```

```powershell
npm run dev
```

- API: http://localhost:4100/api/v1
- Interactive documentation: http://localhost:4100/api/docs

Without `JWT_SECRET` and `ENCRYPTION_KEY` the development server still starts, but makes new ones
each time: everyone is signed out on restart and stored second-factor secrets stop working.

## Quick local login

`npm run dev:admin` (with the server stopped) creates an owner account whose username and password
are both the word `admin`. It only works with the embedded development database, a production
server refuses it, and `npm run owner:create` switches it off. In development the server accepts
connections from this computer only. Do not keep real records under this account.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Compile in watch mode and restart on change |
| `npm run build` / `npm start` | Production build and start |
| `npm test` | Starts the real application on an in-memory PostgreSQL and tests it over HTTP |
| `npm run typecheck` | Type check |
| `npm run lint` | Biome |
| `npm run db:generate` | New migration after editing `src/database/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run owner:create` | First owner account only |

## Layout

| Path | Contents |
|---|---|
| `src/access/` | Role matrix and record scope |
| `src/auth/` | Sign-in, sessions, second factor, guards |
| `src/resources/` | One engine for list, read, create and change, plus per-record rules |
| `src/documents/` | Upload, versions, review, access log, file storage |
| `src/finance/` | Invoices, payments, expenses, reconciliation, totals |
| `src/integration/` | API keys and the routes the website calls |
| `src/workflows/` | Lead conversion, duplicates, assessment outcome, handoff claim |
| `src/portal/` | Client portal: client accounts and sessions, what a client sees, staff preview |
| `src/team/`, `src/reports/`, `src/system/` | Staff accounts; counts and reminders; health, connections, settings |
| `drizzle/` | Plain SQL migrations |

## Using the API

Sign in with `POST /auth/login`. Send `Authorization: Bearer <accessToken>`. Access tokens last 15
minutes; `POST /auth/refresh` gives a new pair, and each refresh token works once. Accounts with
the second factor on get a `challengeToken` first, to send with the code to `POST /auth/mfa`.

Collections follow the frontend adapter: `GET /<name>?search=&sort=&direction=&page=&pageSize=`
plus any field as a filter, answering `{ items, total, page, pageSize }`. `pageSize` defaults to
100, at most 500. Nothing can be deleted.

| Area | Collections | Further routes |
|---|---|---|
| Leads | `contacts`, `leads`, `study-profiles`, `work-profiles`, `activities`, `notes` | `leads/:id/convert`, `leads/:id/duplicates` |
| Clients | `clients`, `cases`, `visa-types`, `assessments`, `sources` | `assessments/:id/outcome` |
| Documents | `documents` | `POST documents` (multipart, field `file`), `documents/:id/versions`, `.../versions/:n/file`, `.../review`, `.../comments`, `GET documents/categories` (category names in use) |
| Daily work | `tasks`, `appointments`, `conversations`, `messages`, `handoffs`, `notifications` | `handoffs/:id/claim`, `reminders` |
| Finance | `invoices`, `payments`, `expenses`, `statement-lines` | `invoices/:id/issue`, `.../void`, `payments/:id/confirm`, `.../fail`, `.../refund`, `.../reverse`, `expenses/:id/approve`, `.../reject`, `statement-lines/:id/match`, `finance/summary` |
| Administration | `users`, `audit`, `knowledge`, `answers`, `api-clients`, `events`, `failures` | `users/:id/reset-access`, `api-clients/:id/revoke`, `settings`, `chatbot/settings`, `connections`, `reports/summary`, `health` |

### Website and chatbot

An owner or system administrator makes a key with `POST /api-clients` and chooses its scopes. The
key is shown once. The website sends it as `X-API-Key` **from its server, never from browser code**.
Writes need an `Idempotency-Key` header, so a retry is not applied twice.

| Scope | Route |
|---|---|
| `lead:create` | `POST integration/leads` |
| `lead:search` | `POST integration/leads/search` |
| `lead:read` / `lead:update` | `GET` / `PATCH integration/leads/:id` |
| `lead:summary`, `lead:note` | `POST integration/leads/:id/summary`, `.../notes` |
| `followup:request` | `POST integration/leads/:id/follow-ups` |
| `handoff:create` | `POST integration/handoffs` |
| `availability:read` | `GET integration/availability?from=&to=` (booked times only) |
| `booking:write` | `PUT integration/bookings/:reference`: a website consultation booking, sent when made and after every change. Finds or creates the lead and keeps one appointment in step (an older copy gets 409). The consultant is matched to staff by email, else the owner |

## Rules the server enforces

- Every route needs a permission; one without is refused.
- Counsellors reach their own and unassigned records only.
- Finance staff cannot open documents, and do not receive passport or address details.
- Timeline entries, notes, the audit log and the document access log are only ever added to.
- Issued invoices are not edited. Corrections are a void, refund or reversal, with a reason.
- Nobody approves their own expense. Nobody changes their own role. One active owner must remain.
- Uploads: PDF, JPG, PNG, DOCX, up to 10 MB, checked by content.
- A knowledge record or source cannot be "Verified" without a source address and a date.

## Not connected yet

| Service | State |
|---|---|
| PostgreSQL / Supabase | Works by setting `DATABASE_URL`; **not yet tried against a real server** |
| Supabase Storage | Written; used when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set; **not yet tried** |
| Email | No connector. Invitation and reset links are returned to the administrator to pass on |
| WhatsApp, Messenger, Instagram | Written and tested against a pretend Meta server; **not yet tried with real Meta keys**. Off until configured (see below) |
| Calendar | No connector. Staff confirm appointments by hand |
| AI assistant, CV reading | No connector |
| Accounting system | No connector |

Adding keys for email, calendar, AI and accounting does nothing until each connector is written.

## WhatsApp, Messenger and Instagram

Both come from one Meta developer app (free to set up). Meta posts each message to this server as it
happens, and the server saves it. Nothing is read back from Meta later.

**What it does**

- Saves every message to the Inbox. A new person becomes a lead (source `whatsapp` or `messenger`);
  a WhatsApp number that matches an existing lead's phone joins that lead.
- Photos and PDF/JPG/PNG/DOCX files are downloaded at once (Meta's links expire) and kept as
  documents on the lead. Other file types are noted in the message and not saved.
- Sends staff replies from the Inbox, and follows sent, delivered, read and failed reports.
- Shows the 24-hour reply window on the conversation. Replies are only sent inside it.
- Ignores repeated deliveries, and refuses any post that is not signed with the app secret.

**What it does not do**: send message templates (so no first message and no reply after 24 hours;
the reply is saved and marked "Template only"), pull old chats, or send files.

**Instagram**

Direct messages come through the Messenger Platform, with the same app, webhook address and app
secret. The account must be professional (business or creator) and linked to a Facebook Page; its
id is the Instagram account id, and its key is that Page's access token with `instagram_basic`,
`instagram_manage_messages` and `pages_manage_metadata`. Subscribe the webhook's Instagram object
to `messages` and `messaging_seen`. In the Instagram app turn on *Message controls → Allow access
to messages*. Meta needs App Review approval before messages from people without a role on the
app arrive. Replies: 24 hours, up to 1,000 bytes (Bangla letters are 3 bytes each). Instagram
reports "read" but not "delivered". A message the sender deletes is hidden in the Inbox.

**Several numbers and pages, each with its own staff**

- Numbers and pages live in `channel_accounts`: name, Meta's id (WhatsApp phone number id or page
  id), the access key encrypted with `ENCRYPTION_KEY` (AES-256-GCM; only its last four characters
  are ever returned), on or paused, and `member_ids`, the staff who use it.
- A message is saved only if it arrives for one of our active numbers or pages; its conversation
  records which (`conversations.account_id`). The same person writing to two numbers is two
  conversations. Replies go out from that number or page, with its own key.
- Counsellors see and answer only conversations on numbers and pages they are given; the owner and
  operations see all. New-message alerts go to the staff on that number (or owner and operations).
- Only the owner and system administrator add numbers, replace keys, pause, or choose staff. Each
  change is in the audit log. A key is checked with Meta before it is saved.

| Route | Who | Does |
|---|---|---|
| `GET channels` | integrations, read | Meta app status, numbers and pages (never keys) |
| `GET channels/mine` | inbox | The numbers and pages this person works on |
| `POST channels` | owner, sysadmin | Add a number or page (checked with Meta first) |
| `PATCH channels/:id` | owner, sysadmin | Rename, replace key, pause or turn on, choose staff |
| `POST channels/:id/check` | owner, sysadmin | Ask Meta again whether the saved key works |
| `PUT channels/meta-app` | owner, sysadmin | Save the app secret and verify token (encrypted) |

**Setting up**

1. In the Meta developer app, add the WhatsApp, Messenger and Instagram messaging use cases and
   make a System User token.
2. In the CRM: *Configuration → Messaging channels → Enter app values*: the app secret and a
   verify token (any long text you invent). `META_APP_SECRET` and `META_VERIFY_TOKEN` in
   `backend/.env` also work and win if set.
3. In Meta's webhook settings for both products, set the callback address to
   `https://<your-server>/api/v1/webhooks/meta` and the verify token to the same text.
   Subscribe WhatsApp to `messages`; subscribe Messenger to `messages`, `messaging_postbacks`,
   `message_echoes`, `message_deliveries` and `message_reads`.
4. *Add WhatsApp number* / *Add Facebook page* / *Add Instagram account* for each one: name, id
   (a WhatsApp number also needs its WhatsApp Business Account ID)
   and access key; tick its staff.
   Adding one also subscribes it to the app (`subscribed_apps`), without which Meta sends nothing.
5. Meta needs a public HTTPS address, so the server must be deployed first (or use a tunnel while
   testing on a computer).

`ENCRYPTION_KEY` must not change once keys are saved: they could no longer be read, and would
have to be entered again. Costs: receiving and replying inside 24 hours is free; templates (not
built) are charged by Meta.

## AI replies

The AI answers WhatsApp, Messenger and Instagram messages when the office is closed. Owner and system
administrator set it up under *Configuration → AI replies*; the key is stored encrypted and never
shown again.

| Route | Who | Does |
|---|---|---|
| `GET ai/status` | inbox | Off, working or stopped (and why) |
| `GET ai/settings` | chatbot, read | Settings, replies today and this week (never the key) |
| `PUT ai/settings` | owner, sysadmin | Save settings; `apiKey` is write-only |
| `POST ai/check` | owner, sysadmin | A tiny real request; clears a stop when it works |

Rules, in order: feature on; conversation not in a person's hands; office closed (or "always");
limits not reached; nobody answered the latest message. Any staff reply pauses the AI in that
conversation. No credit, a bad key or a wrong model stop it and alert the owner; customers then get
the fixed office-closed message instead. `AI_BASE_URL` exists only for tests.

`GEMINI_API_KEY` in `.env` works without entering a key in the CRM (model `gemini-3.5-flash-lite`
unless changed there). A key saved in the CRM wins. The AI still has to be switched on. A free key
is for testing with made-up messages only: Google may use what is sent to improve its products,
which the paid plan does not do.

## Client portal

Clients sign in to see their applications' milestones. Their accounts and sessions are separate
from staff accounts; a client session cannot open any staff route.

| Who | Route | Does |
|---|---|---|
| Client | `POST portal/set-password` | Sets a password from the one-time link (also a reset) |
| Client | `POST portal/login` | Returns a session token for 14 days |
| Client | `GET portal/me` | Their own progress: applications, stage, milestones with dates |
| Client | `POST portal/logout` | Ends the session |
| Staff (clients, read) | `GET clients/:id/portal` | Access status and exactly what the client sees |
| Staff (clients, update) | `POST clients/:id/portal/link` | Creates access or a new password link (7 days) for the given email |
| Staff (clients, update) | `POST clients/:id/portal/disable` | Turns access off and signs the client out |

The link is returned to the staff member to pass on (no email service). What is shown is decided
in one place, `src/portal/portal.view.ts`; nothing else is sent to a client.

## Configuration page

- `GET /config/role-access`, `PUT /config/role-access` (owner only, reason required): changes
  from the default role matrix, stored in `settings` under `role-access`, applied by
  `access/policy.ts` at once and when the server starts. Locked cells (owner on team, settings
  and audit; everyone on their own profile) are ignored. Recorded in the audit log.
- `GET /config/status`: which settings are present, as true or false. Secret values are never
  returned.

## Deploy (Render + Supabase, free tiers)

1. **Supabase**: create a project and a **private** storage bucket named `crm-documents`. Copy the
   database connection string (the session pooler one works from Render), the project address and
   the service role key. The service role key belongs on the server only.
2. **Render**: new web service from this repository.
   - Root directory: `backend`
   - Build command: `npm ci --include=dev && npm run build`
   - Start command: `npm start`
   - Health check path: `/api/v1/health`
3. Environment: `NODE_ENV=production`, `NODE_VERSION=26`, `DATABASE_URL`, `DATABASE_SSL=true`,
   `DATABASE_CA_FILE` (if the connection reports a self-signed certificate: upload Supabase's
   certificate as a secret file), `JWT_SECRET`, `ENCRYPTION_KEY`, `CORS_ORIGINS` (the frontend's
   address), `TRUST_PROXY=1`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET`.
4. First owner: Render's free tier has no shell, so run `npm run owner:create` on your computer
   with `DATABASE_URL` (and the SSL settings) in `.env`, then remove them.

Keep `ENCRYPTION_KEY` safe: if it changes, second factors must be set up again.

Free tiers have limits that matter for a real office: the Render service sleeps when idle, and the
Supabase project pauses after a period without use and has limited backups. Check the current terms
before storing real client data.

## Moving to another host (for example a Hostinger VPS)

Install Node.js 26 and PostgreSQL, copy the `backend` folder, set the same environment variables,
then `npm ci --include=dev`, `npm run build`, `npm start` behind an HTTPS proxy. Move the database
with `pg_dump` and `pg_restore`. With the `SUPABASE_*` values empty, files are kept in
`DATA_DIR/files`; copy them there from the bucket and include that folder in backups. Migrations
are standard SQL.

## Known gaps

- Settings, chatbot settings, notification preferences, availability and duplicate decisions are
  not yet saved by the screens.
- The frontend keeps the session tokens in the browser's local storage; a script injected into the
  page could read them.
- The frontend reads whole collections and filters on screen, which will slow down with many
  thousands of records.
- The second factor is optional; it is not yet forced on privileged roles.
- A second approver for owner access, exports and high-value finance (specification) is not built.
- No export routes, no deletion or retention rules for documents (owner decision pending).
- No virus scanning of uploads.
- Passport numbers rely on the database's own encryption at rest.
- Reminders are worked out when requested; nothing runs on a timer, so nothing is pushed.
- Response-time, forecast and lead-score figures have no agreed rule and are not produced.
- The visa categories seeded on first start are examples, not official requirements.
- Rate limits are held in memory, which suits one server instance.
