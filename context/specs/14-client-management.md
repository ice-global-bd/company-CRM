# Unit 14: Lead and client management

## Goal
Keep leads and clients completely separate, with conversion, per-client visa cases and document management (owner request, 3 December 2026).

## Design
Navigation groups "Lead management" (Leads) and "Client management" (Clients, Visa cases, Documents, Visa requirements). Replaces the Students and Work visa clients pages.

## Implementation
- Records: `Client` (profile), `ServiceCase` (one visa application; many per client), `VisaType` (stages and checklist per category), `CrmDocument` (versions, notes, access log, expiry).
- A client keeps its person record (`leadId`), so tasks, appointments, notes and history carry over at conversion. Converted people leave the lead lists.
- Six categories: Business, Student, Tourist, Work, Family, Digital Nomad. Checklists and stages are EXAMPLES, editable, awaiting the owner's approved lists.
- Files: PDF, JPG, JPEG, PNG, DOCX up to 10 MB, held in browser memory; PDF and images preview.

## Dependencies
- none

## Verify when done
- [x] Convert a lead without retyping; lead disappears from the board
- [x] Upload, preview, request correction, replace with version history, see who did what
- [x] Second application on the same client with its own checklist
- [x] Requirements editable per category
- [ ] Real storage, server audit trail and reminders (backend phase)
