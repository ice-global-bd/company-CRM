# ICE Global CRM

Standalone staff application for ICE Global.

**Current state:** the screens run either as a demonstration on sample data, or connected to the
backend in `backend/`. Nothing is deployed yet.

## Run the demonstration (sample data)

Needs Node.js 26.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3100. The yellow **Demo data** button switches roles, shows demo money figures and forces empty or error states. Reloading the page resets all data.

## Run with the backend (real, saved data)

Set up the backend once, following [`backend/README.md`](backend/README.md) (settings file and
first owner account). Then keep two terminals open.

Terminal 1:

```powershell
cd backend; npm run dev
```

Terminal 2:

```powershell
npm run dev:live
```

Open http://localhost:3100 and sign in with the owner account. It starts empty. Stop the
demonstration first, as both use port 3100.

For a deployed frontend, set `NEXT_PUBLIC_API_BASE_URL` to the backend address ending in
`/api/v1` before building, and add the frontend address to the backend's `CORS_ORIGINS`.

## Checks

`npm run check` runs the type check, lint and production build.

## Folders

| Folder | What is in it |
|---|---|
| `src/` | Frontend code |
| `backend/` | API server, database and its own setup guide |
| `public/` | Logo and app icons |
| `context/` | Project context files, including the **progress tracker**, and unit specs |
| `everyday-report/` | One report per working day |
| `docs/spec/` | UI/UX specification and concept images |
| `docs/methodology/` | The six-file method used to organise the project, with blank templates |
| `docs/handover/` | Milestone reports |

## Branches

- `beta`: new work, waiting for review.
- `main`: reviewed work. The owner merges `beta` into it.

## Start here

- What is done and what is left: [`context/progress-tracker.md`](context/progress-tracker.md)
- Today's work: [`everyday-report/`](everyday-report)
- For developers and AI agents: [`CLAUDE.md`](CLAUDE.md)
