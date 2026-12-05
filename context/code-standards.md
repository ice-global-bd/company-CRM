# Code Standards

## General
- Small single-purpose modules; reuse `components/ui` before writing markup.
- File names kebab-case; components PascalCase; one feature folder per module.

## TypeScript
- Strict mode. No `any`. Domain types live in `src/data/types`.

## Next.js
- Read `node_modules/next/dist/docs/` before using unfamiliar APIs.
- Pages stay server components that render a client feature view.
- Anything reading mock data is a client component.

## Styling
- Tailwind utilities with token colours (`bg-navy`, `text-ink-2`). No raw hex in components.

## Data
- Read through `useList` / `useRecord`; write one record through `useSave`, anything larger
  through `useAction`. Handle loading, error, empty.
- A new writable property must be added to the list in `src/data/api/adapter.ts`.
- Do not write server-owned effects (history, activity, audit) from a screen.
- Forms: zod schema + react-hook-form (`FormDialog`). Payloads match the types in `src/data/types`.

## API Routes
- The API lives only in `backend/`. Do not add `app/api` or server actions to the frontend.

## Backend
- Every route declares `@Require(module, action)`, `@Public()` or an API key scope.
- Unknown request properties are refused; server-managed fields are never accepted from a client.
- Inside a transaction use only the transaction handle (the embedded database has one connection).
- Change the schema in `schema.ts`, then `npm run db:generate`. Never edit an applied migration.
- Relative imports end in `.js`. Do not turn injected classes into type-only imports.
- New tables need row level security switched on in their migration.

## Checks
- `npm run check` must pass before a unit is merged.
- Backend: `npm test` and `npm run lint` in `backend/`.

## Git
- Two branches only (owner decision, 3 December 2026): `beta` for all new work, `main` for what the owner has reviewed.
- Commit and push every update to `beta`. Never commit or push to `main`; the owner merges `beta` into `main`.
- Do not create other branches unless the owner asks. Never delete `beta`.
