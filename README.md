# ICE Global CRM

A private web application for ICE Global staff to manage enquiries, clients, visa applications,
documents, appointments and money. It is separate from the public ICE Global website.

> **Where it stands (5 December 2026):** it works on a developer's computer. It is **not online yet**,
> so please do not put real client information into it.

**Contents**

- Part 1, for everyone: [What it is](#what-it-is) · [How work flows](#how-work-flows) ·
  [Who can do what](#who-can-do-what) · [What works today](#what-works-today)
- Part 2, for developers: [How it is built](#how-it-is-built) · [Run it](#run-it-on-your-computer) ·
  [Going online](#going-online) · [Folders](#folders) · [How changes are made](#how-changes-are-made)

---

# Part 1: For everyone

## What it is

A CRM (customer relationship management system) is one shared place for everything the office knows
about the people it helps. Instead of notebooks, chat threads and spreadsheets, staff see the same
record.

```mermaid
flowchart LR
    people["Students, workers<br/>and other visitors"]
    staff["ICE Global staff"]
    crm(["ICE Global CRM"])

    people -- "enquire by phone, in person<br/>or through a message" --> staff
    staff -- "record, follow up, decide" --> crm
    crm -- "shows what needs<br/>attention today" --> staff
```

### The main areas

| Area | What staff do there |
|---|---|
| **Overview** | See today's picture: new enquiries, overdue follow-ups, appointments, money |
| **Leads** | Track people who have asked about a service but not yet signed up |
| **Clients** | Manage people who are working with ICE Global |
| **Visa cases** | Follow each application through its stages |
| **Documents** | Collect, check and store client files |
| **Tasks and appointments** | Plan calls, meetings and reminders |
| **Inbox and handoffs** | Handle messages and people waiting for a human |
| **Money** | Bills, payments, receipts and office spending |
| **Reports** | Charts and counts about the work |
| **Administration** | Staff accounts, permissions and a history of changes |

## How work flows

### From first question to finished case

A **lead** is someone who is interested. A **client** is someone who has decided to go ahead.
Turning a lead into a client takes one step, and nothing has to be typed again.

```mermaid
flowchart TD
    A(["Someone asks about a service"]) --> B["New lead"]
    B --> C["Contacted"]
    C --> D["Qualified"]
    D --> E["Consultation booked"]
    E --> F["Proposal"]
    F --> G{"Decides to<br/>go ahead?"}
    G -- "Yes" --> H["Becomes a client"]
    G -- "Not now" --> I["Nurture:<br/>stay in touch"]
    G -- "No" --> J["Closed as lost,<br/>with a reason"]
    H --> K["Visa case opened"]
    K --> L["Documents collected<br/>and checked"]
    L --> M["Application submitted"]
    M --> N(["Decision and completion"])
```

The steps after "Visa case opened" differ for each visa type: **Business, Student, Tourist, Work,
Family and Digital Nomad**. One client can have several cases without a second profile.

> The visa stages and document checklists in the app are **examples**. ICE Global needs to supply
> and approve the real ones.

### How a document is checked

```mermaid
flowchart LR
    U["Uploaded"] --> S["Submitted"]
    S --> R["Under review"]
    R --> OK(["Approved"])
    R --> FIX["Needs correction"]
    R --> NO["Rejected"]
    FIX -- "new version uploaded" --> S
    NO -- "new version uploaded" --> S
```

Older versions are kept. When the CRM is connected to its server, it records who viewed or
downloaded each file. Accepted files: PDF, JPG, PNG and DOCX, up to 10 MB.

### How money is recorded

```mermaid
flowchart LR
    D["Bill not finalised"] --> I["Waiting for payment<br/>(bill gets a number)"]
    I --> P["Payment recorded"]
    P --> C["Payment confirmed"]
    C --> PART["Partly paid"]
    C --> FULL(["Paid in full"])
    I -. "mistake, nothing paid" .-> V["Cancelled<br/>with a reason"]
    C -. "money returned or wrong entry" .-> RF["Refund or reversal<br/>as a new entry"]
```

The money pages use everyday words (“bill”, “still to be paid”, “money left over”) and each has a
**What do these words mean?** list with the accounting term beside it.

Money records are **never deleted**. A mistake is corrected by adding a record that explains it.
Nobody can approve their own expense. This is not an accounting system.

## Who can do what

Each person signs in and sees only what their role allows.

| Role | Leads and clients | Documents | Finance | Staff accounts |
|---|---|---|---|---|
| **Owner** | Everything | Yes | Everything | Manage |
| **Operations manager** | Everything | Yes | No | View |
| **Counsellor** | Own and unclaimed records | Yes, for those records | No | No |
| **Finance officer** | View | No | Everything | No |
| **System administrator** | No | No | No | Manage (not owners or administrators) |
| **Marketing / content** | No | No | No | No |
| **Read-only reviewer** | No | No | View | No |

This follows the specification's *proposed* permissions. The owner still needs to confirm them.

## What works today

| | Item |
|---|---|
| ✅ | All screens, on computers, tablets and phones, in light and dark |
| ✅ | A demonstration with made-up data |
| ✅ | A connected version with real sign-in that saves what you enter |
| ✅ | Leads, clients, visa cases, documents, invoices and payments saving to the database |
| 🟡 | Some settings pages do not save yet (they say so on screen) |
| 🟡 | A secure entry point for the website and chatbot exists, but the website does not use it yet |
| ⬜ | Putting it online |
| 🟡 | WhatsApp, Messenger and Instagram messages arriving in the Inbox and replies going out (built and tested with a pretend Meta; needs your Meta keys and an online server) |
| ⬜ | Sending email |
| ⬜ | Calendar, AI assistant and accounting system connections |

The detailed list is in the [progress tracker](context/progress-tracker.md).
Daily summaries, written in plain language first, are in [`everyday-report/`](everyday-report).

### Words used in this project

| Word | Meaning |
|---|---|
| **Frontend** | The screens you see and click |
| **Backend** | The part behind the screens that checks sign-in, applies rules and saves data |
| **Database** | Where the records are kept |
| **Demo mode** | Screens with made-up data; reloading the page resets it |
| **Connected mode** | Screens working with the backend; data is saved |
| **Deploy** | Put the application online so staff can reach it |

---

# Part 2: For developers

## How it is built

Two separate applications in one repository. Each has its own packages and can be deployed alone.

```mermaid
flowchart LR
    subgraph browser["Staff browser"]
        UI["Frontend<br/>Next.js, React, Tailwind"]
    end
    subgraph server["backend/"]
        API["REST API<br/>NestJS"]
    end
    DB[("PostgreSQL<br/>local: PGlite")]
    FILES[("Files<br/>local disk or<br/>Supabase Storage")]
    SITE["Public website<br/>and chatbot<br/>(not wired up yet)"]

    UI -- "HTTPS and JSON,<br/>signed-in requests" --> API
    SITE -. "API key" .-> API
    API --> DB
    API --> FILES
```

### Two ways the screens get data

```mermaid
flowchart TD
    S["Screens"] --> A["Data adapter<br/>src/data"]
    A --> Q{"NEXT_PUBLIC_API_BASE_URL<br/>set?"}
    Q -- "No" --> M["Demo mode<br/>sample data in memory"]
    Q -- "Yes" --> L["Connected mode<br/>calls the backend"]
```

Screens never know which one is in use.

### What happens on a request

```mermaid
sequenceDiagram
    actor Staff
    participant UI as Frontend
    participant API as Backend
    participant DB as Database

    Staff->>UI: Sign in
    UI->>API: Email and password
    API->>DB: Check account
    API-->>UI: Short-lived token
    Staff->>UI: Save a change
    UI->>API: Request with token
    API->>API: Check role and record scope
    API->>DB: Save the change and an audit entry
    API-->>UI: Saved record
    UI-->>Staff: Confirmation
```

### Technology

| Layer | Used |
|---|---|
| Runtime | Node.js 26 |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query and Table, Recharts |
| Backend | NestJS 12, TypeScript, Drizzle ORM, Swagger |
| Database | PostgreSQL; embedded [PGlite](https://pglite.dev) for local work and tests |
| Sign-in | Passwords hashed with scrypt, rotating sessions, optional second factor (TOTP) |

## Run it on your computer

You need **Node.js 26**. No database installation is needed. Commands are for PowerShell, starting
in the repository folder.

### Option A: demo mode (quickest)

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3100. The yellow **Demo data** button switches roles and forces empty or
error screens. No sign-in is needed.

All the sample records are in [`src/data/mock/dummy.json`](src/data/mock/dummy.json): made-up
staff, leads, clients, visa cases, documents, appointments, conversations and money. Edit that file
to change what the demonstration shows. Dates are written relative to today (`@-3 14:30` means
three days ago), so the demonstration does not go stale. Changes made on screen last until the page
is reloaded.

### Option B: connected mode (data is saved)

```mermaid
flowchart LR
    s1["1. Install"] --> s2["2. Settings file"] --> s3["3. Create account"] --> s4["4. Start backend"] --> s5["5. Start frontend"]
```

**1. Install**

```powershell
npm install; cd backend; npm install; cd ..
```

**2. Settings file** (first time only; it must not already exist)

```powershell
Copy-Item backend/.env.example backend/.env
```

Fill in `JWT_SECRET`, `ENCRYPTION_KEY`, `OWNER_NAME`, `OWNER_EMAIL` and `OWNER_PASSWORD`
(12 characters or more). See [`backend/README.md`](backend/README.md) for how to make the secrets.
Never commit or share this file.

**3. Create the first account** (with the backend stopped)

```powershell
cd backend; npm run owner:create; cd ..
```

For a throwaway login on your own computer only, run `npm run dev:admin` in `backend/` instead.
See [Quick local login](backend/README.md#quick-local-login).

**4. Start the backend** in one terminal

```powershell
cd backend; npm run dev
```

**5. Start the frontend** in a second terminal

```powershell
npm run dev:live
```

| Address | What it is |
|---|---|
| http://localhost:3100 | The CRM |
| http://localhost:4100/api/v1 | The backend |
| http://localhost:4100/api/docs | Interactive API documentation |

Demo mode and connected mode both use port 3100, so run one at a time.
Local data is kept in `backend/.data` and is not backed up.

### Checks

| Where | Command | Does |
|---|---|---|
| Repository folder | `npm run check` | Type check, lint, production build |
| `backend/` | `npm test` | Starts the backend on a temporary database and tests it |
| `backend/` | `npm run lint` | Lint |

On the current development PC the lint tool cannot start (a Microsoft Visual C++ runtime is
missing). See Known Issues in the [progress tracker](context/progress-tracker.md).

## Going online

Planned, **not done or tried yet**:

```mermaid
flowchart LR
    V["Frontend<br/>on Vercel"] --> R["Backend<br/>on Render"]
    R --> SB[("Supabase<br/>database and files")]
```

- Backend steps and settings: [`backend/README.md`](backend/README.md#deploy-render--supabase-free-tiers).
- Frontend: set `NEXT_PUBLIC_API_BASE_URL` to the backend address ending in `/api/v1` before
  building, and add the frontend address to the backend's `CORS_ORIGINS`.
- Free tiers have limits; check them before storing real client data.
- A later move to another host, such as Hostinger, is described in the backend guide.

## Folders

```text
company-CRM/
├── src/               Frontend code
├── public/            Logo and app icons
├── scripts/           Helper to start connected mode
├── backend/           API server, database migrations, tests, its own guide
├── context/           Project context, progress tracker and unit specs
├── everyday-report/   One report per working day
└── docs/
    ├── spec/          UI/UX specification and concept images
    ├── methodology/   How the project is organised, with templates
    └── handover/      Milestone reports
```

## How changes are made

```mermaid
flowchart LR
    W["New work"] --> B["beta branch"]
    B --> REV{"Owner reviews"}
    REV -- "Approved" --> M["main branch<br/>(owner merges)"]
    REV -- "Changes needed" --> W
```

- `beta`: new work, waiting for review.
- `main`: reviewed work. Only the owner merges into it.
- Update the [progress tracker](context/progress-tracker.md) after meaningful changes, and add the
  day's report.

## Where to read more

| Question | Read |
|---|---|
| How do I use the CRM day to day? | **How to use** inside the CRM (`/guide`) |
| How do I add to, change or look after the CRM? | [`docs/maintenance-guide.md`](docs/maintenance-guide.md) |
| Where are role access, connections and system settings? | **Settings & admin → Configuration** inside the CRM |
| What is the product and its scope? | [`context/project-overview.md`](context/project-overview.md) |
| How is it designed? | [`context/architecture.md`](context/architecture.md) |
| What is done and what is left? | [`context/progress-tracker.md`](context/progress-tracker.md) |
| How does the backend work, and what are its rules and gaps? | [`backend/README.md`](backend/README.md) |
| What should the screens look like? | [`docs/spec/`](docs/spec) |
| I am a developer or AI agent starting work | [`CLAUDE.md`](CLAUDE.md) |
