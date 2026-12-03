# Unit 02: Data layer

## Goal
Typed mock data behind one adapter.

## Design
Follow spec section(s) 15 and `context/ui-context.md`.

## Implementation
Types, CrmDataAdapter, mock implementation with latency, forced error and empty switches, React Query hooks.

## Dependencies
@tanstack/react-query

## Verify when done
- [ ] No screen imports fixtures
- [ ] Loading, empty, error and no-permission states where data is shown
- [ ] `npm run check` passes; no console errors
