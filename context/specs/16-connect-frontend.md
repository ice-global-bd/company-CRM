# Unit 16: connect the frontend to the backend

Owner request, 5 December 2026: "yes, connect the frontend to the backend".

## How it works

- `NEXT_PUBLIC_API_BASE_URL` empty: the demonstration on sample data, as before.
- Set (`npm run dev:live`): real sign-in, and every screen reads and saves through the backend.
- `src/data/api/` holds the session, the API adapter and its actions. It sends only the properties
  a person may set; the server decides identities, times, history and permissions.
- Work that is more than one record change is an action (`src/data/adapter/actions.ts`),
  implemented for both modes: conversion, documents, refunds, staff access, API keys.

## Not connected

Settings, chatbot settings, notification preferences, appointment availability and duplicate
decisions are not saved to the server, and the screens say so. Outside services are not connected.
