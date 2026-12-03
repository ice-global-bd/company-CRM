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
- Read through `useList` / `useRecord`; write through `useSave`. Handle loading, error, empty.
- Forms: zod schema + react-hook-form (`FormDialog`). Payloads match the types in `src/data/types`.

## API Routes
- None. Do not add `app/api` or server actions in this phase.

## Checks
- `npm run check` must pass before a unit is merged.

## Git
- Work directly on `main` (owner decision, 3 December 2026). Do not create feature branches unless the owner asks.
- Commit each change with a clear message. Push when the owner asks.
