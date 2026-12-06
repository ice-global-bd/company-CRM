# Unit 15: backend API

Owner request, 5 December 2026: "write the backend of the project please and for all the apis i
will add them later". Read as: build the whole backend now; the owner supplies keys for outside
services later.

## Built

- NestJS REST API in `backend/`, with Swagger, PostgreSQL migrations and tests.
- Sign-in, second factor, invitations, sessions, role permissions, counsellor record scope.
- Every frontend adapter collection, with the same field names.
- Lead conversion, visa cases, documents with versions and access log, finance rules, reports,
  reminders, website integration with API keys.

## Not in this unit

- Connecting the frontend to the API.
- Connectors for email, messaging, calendar, AI and accounting.
- Deployment, and any test against a real Supabase project.

## Assumptions to confirm

1. The permission matrix (specification 4.3, "proposed") is the real one.
2. Finance staff may not open client documents.
3. Counsellors may claim unassigned work but not assign it to others.
4. The website may create and search leads, and add notes to any lead, but edit only leads that
   came from the website.

Details, rules and gaps: `backend/README.md`.
