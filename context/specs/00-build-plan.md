# Build plan

| Unit | Name | Phase | Depends on |
|---|---|---|---|
| 01 | Foundations: tokens, fonts, UI primitives, gallery | 1 | — |
| 02 | Data types, adapter, fixtures | 1 | 01 |
| 03 | App shell, navigation, roles, auth screens | 1 | 02 |
| 04 | Overview dashboards | 2 | 03 |
| 05 | Leads, lead detail, contacts, students, work clients | 2 | 03 |
| 06 | Tasks and follow-ups, appointments | 2 | 05 |
| 07 | Applications, documents, CV review | 3 | 05 |
| 08 | Inbox, handoffs | 3 | 05 |
| 09 | Finance | 3 | 03 |
| 10 | Reports, notifications | 3 | 03 |
| 11 | Knowledge base, chatbot settings, integrations | 3 | 03 |
| 12 | Team and access, audit log, settings, profile | 3 | 03 |
| 13 | Responsive, accessibility, QA, handover | 4–5 | all |
| 14 | Separate lead and client management, visa cases, client documents | owner change | 05, 07 |
| 15 | Backend API (`15-backend.md`) | 6 | owner request |
| 16 | Connect the frontend to the API (`16-connect-frontend.md`) | 6 | 15 |
| 17 | Deploy, and connect outside services | 6 | 16, not started |
