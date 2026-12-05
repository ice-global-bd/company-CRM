# ICE Global CRM

Standalone staff application for ICE Global.

**Current state:** the frontend is a demonstration on sample data. The backend API is built in
`backend/` but the two are not connected yet.

## Run the frontend

Needs Node.js 26.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3100. The yellow **Demo data** button switches roles, shows demo money figures and forces empty or error states. Reloading the page resets all data.

## Run the backend

See [`backend/README.md`](backend/README.md).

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
