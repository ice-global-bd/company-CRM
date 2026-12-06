# ICE Global CRM — Frontend UI/UX Design Specification

Version 1.0 · 3 December 2026 · For a **new, separate project**

---

## 0. Instructions for the AI development agent

Read this whole document before writing code.

### 0.1 Your task

Build the **frontend UI/UX only** of the ICE Global CRM: a private staff application for leads, counselling, booking, finance and administration, including the screens that will later receive data from the ICE Global website chatbot.

### 0.2 Hard limits

Do **not**:

- build a backend, database, API routes, server actions that persist data, or real authentication;
- connect to any API, AI provider, Meta (WhatsApp/Messenger), calendar, email, payment or accounting service;
- implement business logic: lead scoring, eligibility rules, assignment rules, deduplication, accounting calculations, permission enforcement, retries or scheduling;
- add secrets, keys or real personal data anywhere;
- modify the ICE Global public website. It is a different project.

Do:

- build every screen, state and interaction described here with **typed local mock data** and in-memory state;
- put all data access behind a small typed **data adapter** (section 15) so real APIs can replace the mocks later without rewriting screens;
- stop after the build plan in section 17 and report. Wait for separate instructions before any backend or integration work.

### 0.3 How to read the labels

| Label | Meaning | May you change it? |
|---|---|---|
| **[PDF]** | From the audit "ICE Global Website, AI Chatbot & Operations Backend" (8 November 2026) | Only with the owner's approval |
| **[REQ]** | From the owner's chatbot and CRM requirements | Only with the owner's approval |
| **[SITE]** | Taken from the live design system of the ICE Global website code | Keep consistent |
| **[PROPOSED]** | A design decision made in this document to fill a gap | Yes, if the owner prefers otherwise |

Anything in section 18 (open questions) is **unresolved**. Build it as configurable placeholder UI. Never invent company facts, prices, policies, requirements, staff names or results.

### 0.4 Reference files (in `reference/` beside this document)

| File | What it is | Used for |
|---|---|---|
| `reference/concept-counsellor-lead-workspace.png` | **[PDF]** CRM concept screen | Primary layout for the Leads module |
| `reference/concept-owner-finance-permissions.png` | **[PDF]** CRM concept screen | Primary layout for the Owner dashboard and Finance |
| `reference/concept-eligibility-chat-booking.png` | **[PDF]** website concept screen | Context only: the profile steps the CRM must display |
| `reference/concept-public-homepage.png` | **[PDF]** website concept screen | Context only: **not part of the CRM** |
| `reference/architecture-diagram.png` | **[PDF]** original system boundaries | Context only: superseded by section 1.3 |
| `reference/ice-global-logo.svg` | **[SITE]** official logo | Use this logo. Never redraw or recolour it |

The concept screens are **direction concepts, not approved final designs**. Their logos differ from each other and from the real logo, their colours are approximations, and all names, taglines, amounts and records in them are fictional. Follow their **layout and information structure**; use the design system in section 3 for colour, type and the logo. Do not copy their taglines or claims such as "Trusted by thousands of students".

---

## 1. Product context

### 1.1 Purpose

**[PDF]** Turn website enquiries into traceable work: every enquiry becomes one lead with a source and a named owner, gets follow-up tasks and, when requested, a real consultation booking. Owners can see activity, permissions and cash movement backed by records.

### 1.2 Users

| Role | Main jobs | **[PDF]** limits |
|---|---|---|
| Owner | See business, lead and finance dashboards; approve major expenses, refunds and access changes; view audit log | Owner configuration is visible and logged |
| System administrator | Users, roles, modules, automation, diagnostics | Cannot erase financial history or audit logs |
| Operations manager | View and assign team leads; monitor tasks, appointments, workflows, reports | No finance posting or permission changes unless granted |
| Counsellor | Assigned leads and cases: profile, notes, stage, tasks, appointments, approved messages | No finance records, bulk export or permission changes |
| Finance officer | Invoices, receipts, expenses, evidence, reconciliation; client identity only as needed | Cannot change counselling notes or eligibility, or approve own high-risk transaction |
| Marketing / content | Source and aggregated outcomes; knowledge content if granted | No private notes, documents or unrestricted contact export |
| Read-only reviewer / accountant | Approved reports, ledger records, audit evidence | No changes |

### 1.3 System boundary

**[REQ]** The CRM is a standalone application. The chatbot lives in the website. They talk only through authenticated APIs; neither touches the other's database. The CRM is the source of truth for leads and clients.

```mermaid
flowchart LR
  subgraph Website["ICE Global website (separate project)"]
    W[Website chat widget] --> B[Website backend / chatbot API]
    WA[WhatsApp] --> B
    FM[Facebook Messenger] --> B
    B --> AI[AI service + knowledge retrieval]
  end
  subgraph CRM["ICE Global CRM (this project: UI only)"]
    UI[CRM frontend] -.future.-> API[CRM API]
  end
  B -. "authenticated API (future)" .-> API
```

The dotted lines are future work. In this phase the CRM frontend reads mock data only.

### 1.4 Delivery context

- The website rebuild is complete, and the website chatbot interface exists as a preview with sample replies.
- Chatbot **Phase 2** will connect it to this CRM. This document therefore includes the receiving and monitoring screens (section 10).
- **[PDF]** Start small: lead capture, stages, appointments, tasks, roles, audit log and owner dashboard. Finance views read from an accountant-approved accounting source; a CRM figure is not a set of books.

---

## 2. Technical baseline for the frontend [PROPOSED]

Match the website so staff screens and public site stay consistent.

| Item | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4 with CSS variables (section 3) |
| Font | Inter via `next/font`; add **Noto Sans Bengali** as fallback (Inter has no Bangla glyphs) |
| Icons | Font Awesome Free (solid and regular), rendered as inline SVG |
| Lint / format | Biome |
| Runtime | Node.js 26 |
| Charts, drag and drop, date picker | Choose one small accessible library each only when the screen is built; state why |

Read the installed framework's own documentation before using APIs; Next.js 16 differs from older versions.

Suggested structure:

```text
src/
  app/(auth)/...              sign-in screens
  app/(crm)/...               one folder per module route
  components/shell/           sidebar, top bar, page header
  components/ui/              buttons, fields, table, drawer, badges...
  features/<module>/          module views and module-only components
  data/types/                 TypeScript types
  data/adapter/               CrmDataAdapter interface
  data/mock/                  mock implementation and fixtures
  styles/tokens.css
```

---

## 3. Design system

Same identity as the ICE Global website, adapted for a dense work application.

### 3.1 Colour tokens

**[SITE]** brand values; **[PROPOSED]** semantic values.

```css
:root {
  /* [SITE] */
  --brand-navy: #0f3f6b;
  --brand-gold: #f7bf1b;
  --brand-red: #e20935;
  --brand-pale: #f1f5ff;
  --surface: #ffffff;
  --surface-muted: #f5f5f7;
  --surface-light: #f6f6f6;
  --text-primary: #16171a;
  --text-secondary: #5e5f63;
  --border: #eeeff4;
  --footer-ink: #16171a;
  --ink-deep: #0f0d1d;          /* button hover fill */

  /* [PROPOSED] */
  --border-strong: #dedede;     /* website form border */
  --border-control: #8a8d94;    /* use when the border is the only cue for a control */
  --page-bg: var(--surface-muted);
  --success-fg: #146c43;  --success-bg: #e8f6ee;
  --warning-fg: #7a5200;  --warning-bg: #fff4d6;
  --danger-fg:  #a30d2b;  --danger-bg:  #fdeaee;
  --info-fg:    #0f3f6b;  --info-bg:    #f1f5ff;
  --neutral-fg: #46474b;  --neutral-bg: #eeeff4;
  --ai-fg:      #4b3aa8;  --ai-bg:      #eeebff;  /* anything AI-generated */
  --whatsapp: #25d366;    --messenger: #0866ff;   /* channel icons only */
}
```

Usage:

| Colour | Use | Never |
|---|---|---|
| Navy | Sidebar, headings, links, secondary buttons, visitor chat bubbles | — |
| Gold | Primary button, active navigation item, focus accent, highlight rules | **White text on gold** (contrast 1.7:1). Use `--text-primary` (10.6:1) or navy (6.4:1) |
| Red | Destructive actions, overdue, unread dot | Decoration |
| AI violet | AI summaries, AI replies, AI assessments | Human-verified content |

> Intentional difference from the website: its gold buttons use white text. The CRM uses dark text on gold for readability.

### 3.2 Typography

**[SITE]** Inter, weights 400, 500, 600, 700. **[PROPOSED]** application scale:

| Token | Size / line | Weight | Use |
|---|---|---|---|
| `display` | 30 / 38 | 700 | Page title |
| `h2` | 22 / 30 | 700 | Section title |
| `h3` | 18 / 26 | 700 | Card title, drawer name |
| `body` | 15 / 24 | 400 | Default |
| `small` | 13 / 20 | 400–600 | Table cells, meta |
| `caption` | 12 / 16 | 600 | Badges, column headers |
| `eyebrow` | 12 / 16, uppercase, 0.11em | 700 | Section kicker, navy |
| `metric` | 32 / 38 | 700 | Stat card value (tabular numbers) |

Headings use **sentence case** in the CRM (the website capitalises headings). Inputs are at least 16px on touch devices.

### 3.3 Spacing, radius, elevation

- Spacing scale (px): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Page padding: 32 desktop, 20 tablet, 14 phone. Gap between cards: 16–24.
- **Radius:** buttons `0` **[SITE: square buttons]**; inputs `4px` **[SITE]**; cards, drawers, dialogs, chat bubbles `9px` **[SITE]**; badges and avatars fully round.
- Shadows **[SITE]**: card `0 8px 24px rgb(22 23 26 / 9%)`; raised or hover `0 12px 32px rgb(22 23 26 / 10%)`; overlay `0 18px 60px rgb(22 23 26 / 25%)`. Dense tables use a 1px `--border` instead of a shadow.

### 3.4 Buttons

| Variant | Style | Use |
|---|---|---|
| Primary | Gold background, dark text, square, 700 | One main action per view: "Add new lead" |
| Secondary | Navy background, white text | Confirm, save |
| Outline | 1px navy border, navy text, white | Alternative action |
| Ghost | No border, navy text | Toolbar, table row |
| Danger | Red background, white text (4.9:1) | Void, deactivate, delete |

Sizes: 32 (dense), 40 (default), 48 (form submit and touch). Primary and secondary buttons reuse the **[SITE]** hover: the deep ink colour fills from the top-right and bottom-left corners (two linear-gradient halves, 0.4s) and the label turns white while filled. Disable the effect under `prefers-reduced-motion`. Loading state: spinner replaces the icon, label stays, button is disabled. Icon-only buttons need an `aria-label`.

### 3.5 Forms

- Visible label above every field; helper text below; "Optional" written out; required fields are not marked by colour alone.
- Field: 44px high, 1px `--border-strong`, radius 4px; focus: navy border plus 2px navy ring at 25%.
- Error: red border, message under the field with an icon, and an error summary at the top of long forms.
- Groups in two columns at ≥768px, one below. Sticky footer with Cancel (outline) and Save (secondary) on long forms.
- Warn before leaving with unsaved changes.
- Controls needed: text, textarea, select, combobox, multi-select chips, radio cards, checkbox, switch, date, date-time with time zone, money (currency selector + amount), phone with country code, file drop zone (mock only).

### 3.6 Cards

- **Stat card [PDF concept]:** icon in a 56px round tinted circle, label, value, optional comparison and date range. When there is no data show an em dash `—`, never `0` or an invented figure. Click opens the filtered list.
- **Content card:** header (title, right-aligned link or action), body, optional footer note.
- **Notice card:** tinted background, icon, one or two sentences (for example "Changes recorded with user, time and action.").

### 3.7 Tables

- Header row: `--surface-muted` background, caption style. Rows 52px (compact 40px), 1px dividers, hover `--brand-pale`.
- Sticky header; first column sticky on horizontal scroll.
- Features (UI only): sort, filter bar with removable chips, column chooser, saved views, row selection with bulk bar, pagination, row menu (⋮), density toggle.
- Money right-aligned with currency code; dates as `12 Mar 2026, 2:15 PM` in **Asia/Dhaka**, relative time as secondary text.
- Below 768px each row becomes a card with the same primary fields.

### 3.8 Status badges

Pill with icon or dot **and text**.

| Set | Values → tone |
|---|---|
| Lead stage **[PDF]** | New (info), Contacted (info), Qualified (success), Consultation booked (ai), Proposal (ai), Won (success), Nurture (neutral), Closed – lost (neutral; requires reason) |
| Assessment **[REQ][PDF]** | Possible match (success), Needs counsellor review (warning), Not enough information (neutral) |
| Task | Open (info), Due today (warning), Overdue (danger), Done (success), Waiting for client (neutral) |
| Appointment | Requested (warning), Confirmed (success), Rescheduled (info), Cancelled (neutral), No-show (danger), Attended (success) |
| Invoice / payment | Draft (neutral), Issued (info), Pending (warning), Partly paid (warning), Completed (success), Overdue (danger), Failed (danger), Refunded (neutral), Voided (neutral) |
| Data origin | Self-reported (neutral), Extracted from CV (ai), AI summary (ai), Staff verified (success) |
| Knowledge record | Verified (success), Due for review (warning), Outdated (danger), Unverified (neutral) |
| Integration | Received (info), Processed (success), Failed (danger), Duplicate ignored (neutral), Retrying – reported by website (warning) |
| Consent | Given (success), Withdrawn (danger), Not recorded (warning) |

Stage names must come from a configuration list, not be hard-coded in components.

### 3.9 Other components

App shell · Page header (eyebrow, title, subtitle, actions) · Tabs with gold underline **[PDF concept]** · Right drawer · Modal dialog · Confirm dialog (type-to-confirm for destructive) · Kanban board · Timeline (gold dots, vertical rule) **[PDF concept]** · Avatar with initials · Owner picker · Filter bar · Date-range picker (default "This month") · Search palette (`Ctrl/Cmd + K`) · Notification panel · Toast (success only after the adapter confirms) · Inline banner · Skeleton loaders · Empty state · Error state with retry · Permission-denied state · Not-found state · Offline banner · Stepper · Document viewer frame · Permission matrix · Diff view (previous → new).

### 3.10 Motion

150–250ms ease for drawers, menus and toasts; no looping decoration; respect `prefers-reduced-motion`. The website's cursor follower, preloader and scroll reveals are **not** used in the CRM.

---

## 4. Layout and navigation

### 4.1 App shell [PDF concept]

```text
┌──────────────┬───────────────────────────────────────────────────────────────┐
│ LOGO         │ [🔍 Search leads, students, applications…]   🔔  (SA) Role ▾ │ 72px
│              ├──────────────────────────────────────────────┬────────────────┤
│ ▌Overview    │ Page title                      [+ Primary]  │ Detail drawer  │
│  Leads       │ Subtitle                                     │ (440px, opens  │
│  Inbox       │ [stat] [stat] [stat] [stat]                  │  over or beside│
│  Tasks       │                                              │  content)      │
│  …           │ Module content                               │                │
│ ──           │                                              │                │
│ collapse «   │                                              │                │
└──────────────┴──────────────────────────────────────────────┴────────────────┘
   264px
```

- Sidebar: `--brand-navy` background, white text; active item: **gold fill with dark text** and square-ish 4px corners, as in the concept. Collapses to 72px icons with tooltips.
- Logo: use `reference/ice-global-logo.svg` on a white plate at the top of the sidebar, so its colours stay unchanged. Collapsed state: show the text "ICE" until an approved icon mark is supplied.
- Top bar: white, 1px bottom border; global search; "Create" menu (lead, task, appointment, invoice — filtered by role); notifications with unread dot; user menu (profile, sessions, sign out).
- Drawer: beside content at ≥1400px, overlay below that, full screen on phones.

### 4.2 Navigation tree

| Group | Item | Route | Source | Badge |
|---|---|---|---|---|
| Work | Overview | `/` | [PDF] | — |
| Work | Leads & clients | `/leads`, `/contacts` | [PDF] | Unassigned count |
| Work | Inbox (conversations) | `/inbox` | [PDF][REQ] | Unread |
| Work | Handoffs | `/handoffs` | [REQ] | Open count |
| Work | Tasks & follow-up | `/tasks` | [PDF] | Overdue |
| Work | Appointments | `/appointments` | [PDF] | Today |
| Work | Applications (service cases) | `/applications` | [PDF] | — |
| Finance | Cash flow | `/finance` | [PDF] | — |
| Finance | Invoices & receipts | `/finance/invoices` | [PDF] | Overdue |
| Finance | Payments | `/finance/payments` | [PDF] | Unreconciled |
| Finance | Expenses | `/finance/expenses` | [PDF] | Awaiting approval |
| Insight | Reports | `/reports` | [PDF] | — |
| AI & channels | Knowledge base | `/knowledge` | [REQ] | Due for review |
| AI & channels | Chatbot settings | `/chatbot` | [REQ] | — |
| AI & channels | Integrations & logs | `/integrations` | [REQ] | Failures |
| Admin | Team & access | `/admin/team` | [PDF] | Pending |
| Admin | Audit log | `/admin/audit` | [PDF] | — |
| Admin | Settings | `/admin/settings` | [PROPOSED] | — |
| (top bar) | Notifications | `/notifications` | [PDF] | Unread |
| (user menu) | My profile | `/profile` | [PROPOSED] | — |

Auth screens (outside the shell): `/sign-in`, `/sign-in/verify` (second factor), `/recover`, `/session-expired`, `/no-access`.

### 4.3 Navigation visibility by role [PROPOSED]

● full · ◐ limited (own or assigned records, or read-only) · — hidden

| Module | Owner | Sys admin | Ops mgr | Counsellor | Finance | Marketing | Reviewer |
|---|---|---|---|---|---|---|---|
| Overview | ● | ◐ | ● | ◐ | ◐ | ◐ | ◐ |
| Leads & clients | ● | — | ● | ◐ | ◐ identity only | — | — |
| Inbox / Handoffs | ● | — | ● | ◐ | — | — | — |
| Tasks / Appointments | ● | — | ● | ◐ | ◐ | — | — |
| Applications | ● | — | ● | ◐ | ◐ | — | — |
| Finance (all) | ● | — | — | — | ● | — | ◐ read |
| Reports | ● | ◐ system | ● | ◐ own | ◐ finance | ◐ aggregated | ◐ approved |
| Knowledge base | ● | ● | ● | ◐ read | — | ◐ edit drafts | — |
| Chatbot settings | ● | ● | ◐ | — | — | ◐ messages | — |
| Integrations & logs | ● | ● | ◐ failures | — | — | — | — |
| Team & access | ● | ● | ◐ view | — | — | — | — |
| Audit log | ● | ◐ | ◐ | — | ◐ finance | — | ◐ read |

This only controls what the mock UI shows. **[PDF]** Real authorization must later be enforced on the server by module, action and record scope. Provide a clearly marked **development-only role switcher** to preview every role.

---

## 5. Dashboards (Overview)

One route, different content per role. Every number has a date range, and shows `—` when empty.

### 5.1 Operations / owner overview

**[PDF]** content: new leads, unassigned leads, follow-ups due and overdue, appointments today, opportunities by stage, invoices due, payments received, refunds, cash movement.

```text
Overview                                            [This month ▾]
[New leads] [Unassigned] [Follow-ups overdue] [Appointments today]
[Money received] [Outstanding invoices] [Refunds] [Net cash movement]

┌ Pipeline by stage (horizontal bars) ─────┐ ┌ Needs attention ───────────┐
│ New ▇▇▇  Contacted ▇▇  Qualified ▇ …     │ │ • Unassigned lead  [Assign]│
└──────────────────────────────────────────┘ │ • Failed integration       │
┌ Today's appointments ────────────────────┐ │ • Expense awaiting approval│
└──────────────────────────────────────────┘ └────────────────────────────┘
┌ Leads by source/channel ─┐ ┌ Open handoffs ─┐ ┌ Recent activity (events) ┐
```

Finance cards appear only for Owner and Finance. **[PDF]** Actual cash is visually separate from forecast pipeline; label any forecast "Forecast — not collected".

### 5.2 Role variants

| Role | Top cards | Panels |
|---|---|---|
| Counsellor | My new leads, My follow-ups due, My consultations today, Waiting for client | My task list, my calendar, my handoffs, recently viewed |
| Operations manager | New, Unassigned, Overdue tasks, No-shows | Team workload table, pipeline, response time, queue |
| Finance officer | Money received, Outstanding, Expenses, Net movement | Recent transactions, awaiting approval, unreconciled |
| Marketing | Leads by channel, Qualified enquiries, Booking rate | Campaign/source table (aggregated only) |
| System administrator | Active users, Pending access, Failed integrations, Security events | System health, recent permission changes |

### 5.3 Metric definitions to show in tooltips [PDF]

| Metric | Definition |
|---|---|
| New valid leads | Unique enquiries after duplicate resolution, by source/campaign |
| Qualified enquiries | Leads meeting documented operational criteria; not an admission result |
| First human response | Lead creation to first human reply; median and 90th percentile; automatic acknowledgements shown separately |
| Consultation booking rate | Booked ÷ qualified leads, with period stated |
| Attendance rate | Attended ÷ sessions due in the same cohort |
| Lead-to-paid | New paying clients ÷ qualified leads |
| Cost per qualified lead | Media spend ÷ unique qualified leads, attribution rule stated |
| Acquisition cost | Paid-media-only and fully loaded cost ÷ new paying clients |
| Collected revenue / gross profit | Net collected after refunds and discounts, less direct delivery cost |
| Cash controls | Outstanding, ageing, refunds, unreconciled, awaiting approval, net movement |
| Service quality | Complaints, refund requests, unresolved questions, overdue milestones, referrals |

---

## 6. Core modules

Every module needs: loading, empty, error, no-permission and success states.

### 6.1 Leads & clients — Lead workspace [PDF concept screen]

```text
Lead workspace                                         [+ Add new lead]
Manage and move leads through your counselling pipeline
[New leads —] [Follow-ups due —] [Consultations today —] [Unassigned —]
[Board | Table]  Filters: Owner ▾ Destination ▾ Type ▾ Source ▾ Intake ▾

┌New────┐┌Contacted┐┌Qualified┐┌Consultation┐┌Proposal┐┌Won/Closed┐   ┌ DRAWER ────────────┐
│(AB)   ││         ││         ││  booked    ││        ││          │   │ (AB) Demo Student ✕│
│Name ⋮ ││  card   ││         ││            ││        ││          │   │ Canada • Master's  │
│Country││         ││         ││            ││        ││          │   │ [New]              │
│Intake ││         ││         ││            ││        ││          │   │ Details Activity … │
└───────┘└─────────┘└─────────┘└────────────┘└────────┘└──────────┘   │ ┌Next task───────┐ │
                                                                     │ │Due today  …    │ │
                                                                     │ │[Create task]   │ │
                                                                     │ └────────────────┘ │
                                                                     │ Assigned to ▾      │
                                                                     │ Last contact       │
                                                                     │ Source • Interest  │
                                                                     │ Timeline ●─●─●     │
                                                                     └────────────────────┘
```

- **Card:** initials avatar, name, destination • level (or occupation for work leads), intake, channel icon, owner avatar, due/overdue marker, AI or handoff flag, ⋮ menu.
- **Column header:** tinted per stage, count, ⋯ menu.
- Drag to another column (mock); provide a keyboard alternative "Move to…". Moving to Closed – lost asks for a reason.
- **Table view columns:** Lead ID, Name, Phone (masked until revealed), Type (Study/Work), Destination, Subject or occupation, Intake, Stage, Owner, Source channel, Consent, Next task, Created, Last activity.
- **Add lead dialog:** name, phone, email, enquiry type, destination, source, notes, consent record, owner. Show a "possible existing contact" panel (mock).

### 6.2 Lead / client detail

Drawer for quick work; full page at `/leads/[id]`.

Header: name, stage selector, type, destination, intake, owner, channel, consent badge, actions (Message, Book, Add task, Add note, More).

| Tab | Content |
|---|---|
| Details | Next task card; assignment; last contact; source; contact details; preferred language and hours; communication restrictions / opt-out |
| Profile | Study or work profile (below), each value with a **data origin** badge |
| Assessment | Section 10.4 |
| Conversations | All channel threads for this contact; AI summary |
| Activity | Timeline: created, replies, stage changes, tasks, bookings, handoffs, integration events |
| Applications | Linked service cases |
| Documents | CV and restricted files: name, type, size, uploaded via, access note (mock files only) |
| Notes | Private notes with author and time |
| Finance | Linked invoices and receipts (Owner/Finance only) |
| Consent & privacy | Notice version, consent time, purpose, channel, withdrawal; correction, export and deletion request buttons (UI only) |

**Study profile [REQ]:** full name, phone, email, preferred destination, preferred subject or programme, academic qualification, institution, passing year, CGPA or grades (with scale), IELTS/PTE score, intended intake, approximate budget (currency), financial sponsor, bank statement availability.

**Work profile [REQ]:** name, phone, email, preferred country, occupation, educational qualifications, work experience (repeatable), skills (chips), preferred job or industry, CV.

Unknown values show "Not provided" or "Not sure", never blank guesses.

**[PDF]** Contact, lead, profile, appointment, task, service case, transaction and audit event are separate records. One person may have several enquiries; first-touch source is shown separately from later touches.

### 6.3 Contacts and duplicates

`/contacts`: table of people with channels, number of enquiries and cases. **Duplicate review** screen: two records side by side, matching signals (phone, email, channel identity), differences highlighted, "Merge", "Keep separate", "Needs verification". **[REQ]** Never present identities from different platforms as the same person without verification; there is no automatic merge button.

### 6.4 Tasks & follow-up [PDF]

- Views: My day, All, Calendar. Tabs: Due today, Overdue, Unassigned, Waiting for client, Done.
- Fields: title, related lead/case, due date and time, owner, priority, reminder, repeat, channel, outcome, escalation.
- Completing a task asks for an outcome; offers "Create next follow-up".
- **Follow-up templates (settings, editable) [PDF proposed timings]:** acknowledgement immediately; follow-up after 1 business day, then about 3 and 7; consultation reminders 24 hours and 1 hour before; one rescheduling offer after a no-show; proposal follow-up after a few days. Show a note: "Stops when the person opts out, books, or is out of scope."

### 6.5 Appointments & booking [PDF]

- Calendar (day, week, month) and list; filters by counsellor, status, channel.
- Availability editor: working hours, slot length, capacity, blocked days.
- Booking dialog: lead, purpose, counsellor, slot, meeting channel, notes.
- Always show the time zone **Asia/Dhaka**.
- A booking shows **Requested / awaiting confirmation** until the (future) calendar provider confirms; only then **Confirmed**.
- Detail: reminder log, reschedule, cancel (reason), attendance / no-show, meeting outcome and recap.

### 6.6 Applications (service cases) [PDF]

- Table and board by status. Fields: service type, country/programme, agreed scope, fee, responsible owner, milestones, student inputs and approvals, status.
- Detail: milestone checklist with due dates; document checklist (restricted); activity; linked invoices.
- Proposal view: scope, price, milestones, exclusions, refund terms, student responsibilities — all empty placeholders until supplied.

### 6.7 Inbox / messages [PDF][REQ]

Three panes:

```text
┌ Threads ─────────────┐┌ Conversation ──────────────────────┐┌ Context ───────────┐
│ filters: channel,    ││ header: name, channel, AI on/paused ││ Lead card          │
│ AI/human, unread,    ││ [AI] bubble + sources               ││ Collected fields   │
│ needs reply          ││                      [Visitor]      ││ AI summary         │
│ ● (WA) Name  2m      ││ ── Handed to counsellor ──          ││ Consent            │
│   (Web) Name 1h      ││ [Counsellor] bubble                 ││ Next task          │
│                      ││ composer · template · attach · note ││ [Create/Link lead] │
└──────────────────────┘└─────────────────────────────────────┘└────────────────────┘
```

- Bubbles: visitor (white, left), AI (violet tint, labelled "AI"), counsellor (navy, white text, right, with name), internal note (gold tint, "Only staff see this"), system notice (centred pill).
- Each AI reply can expand **Sources**: title, official URL, last-verified date, status.
- **[REQ]** Replies go through the originating channel; show it beside the send button ("Send via WhatsApp"). Keep channel histories separate within a contact.
- **Take over / Return to AI** switch with a visible state.
- WhatsApp/Messenger: messaging-window indicator ("Reply window closes in …" / "Template required"), template picker, opt-out warning. Values are mock.
- Message states: sending, sent, delivered, read, failed (retry).
- Layout collapses to list → thread → context sheet on small screens.

---

## 7. Finance modules [PDF concept screen]

### 7.1 Owner finance and permissions dashboard

```text
Owner dashboard                                           🔔 (OA) Owner Admin ▾
┌ Finance overview ───────────────────────────────────────────── [This month ▾] ┐
│ [↓ Money received —] [📄 Outstanding invoices —] [👛 Expenses —] [📊 Net —]  │
│   green tint            amber tint                  red tint        blue tint │
└──────────────────────────────────────────────────────────────────────────────┘
┌ Recent transactions ───────────── View all ┐ ┌ Team permissions ─────────────┐
│ Date Reference Type Client Amount Status   │ │ Role  Leads Appts Inv Rep Acc │
│ Demo Demo  Payment received  —  [Completed]│ │ Counsellor ✓  ✓   —   —   —   │
│ Demo Demo  Invoice issued    —  [Pending]  │ │ Finance    —  ✓   ✓   ✓   —   │
│ Demo Demo  Expense           —  [Completed]│ │ Manager    ✓  ✓   ✓   ✓   —   │
└────────────────────────────────────────────┘ │ Admin      ✓  ✓   ✓   ✓   ✓   │
                                               │ "Changes recorded with user…" │
                                               └───────────────────────────────┘
```

The matrix above reproduces the concept for the dashboard summary. Where it differs from the role limits in section 1.2 (for example a technical admin having every tick), the owner must decide; see section 18.

### 7.2 Finance screens

| Screen | Table columns | Detail / actions |
|---|---|---|
| Cash flow | Date, reference, type, client, category, amount, currency, status | Date range; received, outstanding, expenses, refunds, net; chart of movement; export button |
| Invoices & receipts | Number, client, service case, issued, due, amount, paid, status | Preview, record payment, issue receipt, void (reason) |
| Payments | Date, method, external reference, invoice, amount, fee, status, reconciled | Partial payment, reversal, refund as separate entries |
| Expenses | Date, category, vendor, purpose, amount, evidence, submitter, approver, status | Submit, approve, reject; evidence preview |
| Reconciliation (read view) | Statement line, matched record, difference, state | Unmatched queue; period close banner |

UI rules **[PDF]**:

- Every figure opens the records behind it.
- No "edit" or "delete" on posted records: offer **Correct / Reverse**, which shows both entries.
- The submitter's own "Approve" button is disabled with an explanation.
- Closed periods show a lock.
- A persistent note names the accounting source of truth: placeholder "Accounting system: not yet configured".

Do not implement calculations; totals come from mock fixtures.

---

## 8. Reports [PDF]

Report index cards → report page with date range, filters, chart, table, definitions panel, export button (disabled with reason if the role lacks permission).

Reports: source and channel; response time; lead quality; appointments and attendance; stage conversion; services sold; revenue and receivables; reconciled cash movement; counsellor workload; chatbot (section 10.8).

Each chart needs a text/table alternative. Never show a success or approval rate without period, base count and method.

---

## 9. Administration

### 9.1 Team & access [PDF]

- Table: name, email, role, record scope, MFA, status, last login, approved by.
- Invite dialog, edit access, suspend, deactivate (shows "sessions will be revoked").
- **Permission editor:** rows = modules; columns = view, create, edit, assign, export, approve, post payment, refund, delete/void, manage permissions; record scope selector (own, team, all).
- Every change asks for a reason and shows a before/after diff. Second-approver step for super-admin, export and high-value finance permissions.
- Access review screen: scheduled review list with confirm / revoke.

### 9.2 Audit log [PDF]

Read-only table: time, actor, action, object, previous → new, reason, source (user, system, chatbot, integration). Filters and detail drawer. No edit or delete controls anywhere. Sensitive values shown masked.

### 9.3 Notifications [PDF]

- Panel and page: Immediate vs Daily digest; mark read; link to the secure record; timestamp.
- Immediate: new unassigned lead, high-priority review, booking or cancellation, no-show, overdue high-priority task, escalation, payment or refund, permission change, data export, unusual sign-in, failed integration, calendar sync failure.
- Preferences grid: event × channel (in-app, email, approved messaging) × immediate/digest.
- Preview of external alerts must be minimal: "New lead assigned — open secure record". No names, grades or documents.

### 9.4 Settings [PROPOSED]

Organisation profile (empty placeholders); business hours and time zone; destinations; services; lead stages; lost reasons; assignment rules (UI list only); follow-up templates; message templates (English/Bangla); currencies and exchange-rate note; privacy notice and consent text versions; retention (placeholder pending legal review).

### 9.5 Auth screens and profile [PROPOSED]

Sign in (email, password), second factor (6 digits or authenticator), recovery, session expired, no access. Centred card on a navy panel with the logo on white. UI only; accept mock input; no password is stored. Profile: details, role, permissions (read), change password form, active sessions, language.

---

## 10. Chatbot-to-CRM integration UI [REQ]

All of this is display and configuration UI on mock data.

### 10.1 Channel and source indicators

Icon + label everywhere a lead or thread appears: **Website chat, WhatsApp, Messenger, Instagram (later, shown disabled), Website form, Manual, Referral/Other**. Show campaign/UTM when present.

### 10.2 Incoming chatbot lead card

A "From chatbot" banner on new leads: channel, received time, enquiry type, consent badge, external conversation ID, idempotency reference (copyable, in an "Integration details" disclosure), buttons **Review summary**, **Assign**, **Check duplicates**.

### 10.3 AI conversation summary

Violet card: "AI summary — unconfirmed". Sections: goal, collected facts, missing information, questions asked, sources used, suggested next step. Actions: **Confirm**, **Edit**, **Discard**. After confirmation show "Confirmed by (name), time" and keep the original viewable. **[PDF]** The AI proposes; staff confirm. It never changes stage, sends messages or touches finance from this UI.

### 10.4 Eligibility assessment card

```text
Preliminary assessment                                   [AI · not a decision]
Programme: (demo) · Checked: 12 Mar 2026
 University admission   [Needs counsellor review]
 Visa requirements      [Not enough information]
 Financial readiness    [Not enough information]
 Requirement              Needed      Student (origin)       Result
 Minimum CGPA             —           — (self-reported)      Unknown
 English test             —           — (self-reported)      Missing
 Missing: …          Alternatives suggested: …
 Sources: [title] official link · last verified · status
 [Counsellor review] [Add counsellor outcome]
 "Final decisions belong to institutions and government authorities."
```

- Only three outcomes: **Possible match, Needs counsellor review, Not enough information**. Never "Eligible", "Ineligible", "Approved" or a percentage chance.
- Admission, visa and financial readiness are always separate.
- Stale or missing sources show a warning and force "Needs counsellor review" in the mock data.
- Work enquiries use the same card with: occupation criteria, qualifications, experience, skills, documents, official sources.

### 10.5 Handoff queue (`/handoffs`)

- Columns: received, person, channel, **reason**, enquiry type, destination, priority, assigned to, waiting time, status (New, Claimed, Contacted, Resolved).
- Reasons: asked for a person; complex eligibility; uncertain or unavailable information; complaint or sensitive case; application help; professional review needed.
- Detail: summary, collected data, transcript, recommended next step, follow-up request; actions **Claim, Assign, Reply, Create task, Book consultation, Resolve**.
- Sensitive or complaint items have a red marker and sit at the top.

### 10.6 CV and document review

Split view: document viewer (mock PDF) | extracted profile form (education, experience, skills, qualifications) with per-field origin badge and confidence hint.

States: uploaded, processing, extracted – awaiting client confirmation, awaiting staff review, confirmed, extraction failed (manual entry), unsupported file. Actions: confirm field, correct, reject, request new file. Show "Personal document — not part of the shared knowledge base". Restricted access notice and "who viewed" list.

### 10.7 Consent and privacy elements

Consent badge on lists; consent panel with notice version, exact notice text, time, channel, purpose, separate marketing permission, withdrawal history. Banner when consent is missing: "Do not contact for marketing". Data request actions: locate, correct, export, delete (confirm dialogs, UI only).

### 10.8 Integrations & logs (`/integrations`)

| Tab | Content |
|---|---|
| Health | Cards per connection: Website chatbot API, WhatsApp, Messenger, Calendar, Accounting, Email — status (Not configured, Connected, Degraded, Down), last event, error count |
| API access | Clients table: name, scopes (create lead, search, update, read permitted info, add summary, add note, follow-up request, handoff, availability), created, last used, status. "New key" dialog shows a **fake** one-time value; afterwards only masked. Rotate, revoke |
| Activity | Request log: time, operation, source, result, lead, idempotency reference, duration. Detail shows a **redacted** payload preview |
| Failures | Failed or rejected submissions: reason, attempts, first/last seen, state, **Retry**, **Resolve**, **Discard** (UI only). Banner: "Items still queued on the website appear only if the website reports them." |
| Chatbot usage | Conversations, by channel and language, handoff rate, unanswered questions, abstentions, flagged answers, errors |
| Answer review | Sample conversations to rate: correct, unsupported, wrong source, should have escalated; reviewer comment |

### 10.9 Chatbot settings (`/chatbot`)

- General: assistant name, welcome message, suggested questions (add, reorder, remove), languages (English, Bangla), availability message.
- Disclosure and privacy: AI disclosure, privacy notice, consent wording, "do not upload" guidance.
- Channels: enable/disable per channel, status, message templates and approval status.
- Handoff: reasons, default queue, out-of-hours message.
- **Live preview panel** that matches the website widget: navy header with 3px gold bottom border, round white "ICE" avatar, assistant name, status dot, cream preview banner, white assistant bubbles, navy visitor bubbles, pill-shaped suggested questions, square gold send button, 400×640 window, 150×50 navy pill launcher.
- Draft → Publish pattern with a diff and "changes take effect after integration is built".

### 10.10 Knowledge base (`/knowledge`)

**Destinations [REQ]:** Europe/EU countries, Poland (its own records), Malaysia, Turkey, Canada, Australia, New Zealand. The list is editable data.

Sections: Overview (counts by status, review due) · Destinations · Universities · Programmes · Tuition · Scholarships · Admission requirements · Student visa · Work visa · Documents · Sources · Review queue · Version history.

| Record | Fields [REQ] |
|---|---|
| University | name, country, location, official website, programmes, degree levels |
| Programme | name, university, degree level, duration, intakes |
| Tuition | fee range (min, max), original currency, **estimated** BDT (labelled estimate, with rate date), academic year |
| Scholarship | availability, eligibility, deadline, academic year |
| Admission requirement | qualification, minimum CGPA/grade and scale, IELTS/PTE, subject requirements, documents, intake |
| Student visa | requirements, financial and bank-statement requirements, documents, application guidance, official sources |
| Work visa | eligible occupations, qualifications, experience, skills, other criteria, documents, official government sources |
| Source | title, URL, type (government, university, other), country, date checked, reviewer, review/expiry date, status |

- Every record shows status, last verified, reviewer and linked sources. A record cannot be shown as Verified without a source URL and date (form validation in UI).
- Numeric fields are structured inputs, not free text.
- Document upload (mock): file, country, topic, processing state (Pending, Processing, Ready, Failed).
- Publish workflow: Draft → In review → Published → Archived.
- Banner on stale records: "The assistant should not rely on this until re-verified."

---

## 11. UI that must stay out of the CRM

- The public website and its chat widget (only the settings preview reproduces it).
- The website content admin that already exists in the website project.
- Student or client self-service portal.
- A bespoke accounting ledger (needs separate accountant-approved scope).

---

## 12. Responsive behaviour

Breakpoints aligned with the website: **575, 767, 991, 1199, 1399**.

| Width | Shell | Tables | Board | Drawer | Inbox |
|---|---|---|---|---|---|
| ≥1400 | Full sidebar | Full | All columns | Beside content | 3 panes |
| 1200–1399 | Full sidebar | Full | Horizontal scroll | Overlay | 3 panes |
| 992–1199 | Icon sidebar | Fewer columns | Scroll | Overlay | List + thread; context as sheet |
| 768–991 | Off-canvas menu | Fewer columns | Scroll, snap | Overlay 440 | List + thread |
| 576–767 | Off-canvas | Cards | One column with stage tabs | Full screen | Single pane |
| ≤575 | Off-canvas + bottom bar (Overview, Leads, Inbox, Tasks, More) | Cards | Stage tabs | Full screen | Single pane |

No horizontal page scroll at any width from 320px. Touch targets at least 44px.

---

## 13. Accessibility

- Target WCAG 2.2 AA.
- Keyboard access for everything, including the board ("Move to…"), menus, tabs and dialogs; visible focus ring (navy on light, gold on navy).
- Focus trapped in modals and returned on close; Escape closes.
- Status never by colour alone.
- Labels and text error messages on all inputs.
- Live regions for new messages and toasts.
- Tables with proper headers; charts with table alternative.
- Text zoom to 200% without loss.

---

## 14. Content, language and privacy rules in the UI

- Plain, short wording. Buttons say the action ("Confirm booking").
- English first; keep all strings in a translation file so **Bangla** can be added; user content may mix English, Bangla and Banglish.
- Never claim success before the adapter returns success. Never show "Saved to CRM" for a queued or failed item.
- No wording that guarantees admission, a scholarship, a job or a visa.
- Mask phone, email and sensitive values in lists by role; "Reveal" is an explicit action.
- Money always with currency; BDT conversions always labelled estimates.
- Dates and times in Asia/Dhaka.

---

## 15. Mock data and adapter

### 15.1 Rules

- Obviously fictional: names such as "Demo Student 01", emails at `example.com`, phones such as `+880 1X00-000000`.
- Amounts show `—` on dashboards unless a screen needs a table to be tested; then label rows "Demo".
- A global "Demo data" ribbon in the top bar.
- Provide fixtures for each state: empty, typical, long text, Bangla text, error, no permission.
- Mock latency (300–800ms) and a developer toggle to force errors.

### 15.2 Types (frontend shapes, **not** an API contract)

```ts
type Channel = "web_chat" | "whatsapp" | "messenger" | "instagram" | "web_form" | "manual" | "other";
type EnquiryType = "study" | "work" | "general";
type Origin = "self_reported" | "cv_extracted" | "ai_summary" | "staff_verified";
type AssessmentOutcome = "possible_match" | "counsellor_review" | "not_enough_information";

interface Field<T> { value: T | null; origin: Origin; updatedAt: string }

interface Contact {
  id: string; fullName: string; phone?: string; email?: string;
  language?: "en" | "bn"; channelIdentities: { channel: Channel; handle: string; verified: boolean }[];
}

interface Lead {
  id: string; contactId: string; type: EnquiryType; stageId: string; ownerId?: string;
  destination?: string; intake?: string; source: Channel; campaign?: string;
  consent: { status: "given" | "withdrawn" | "not_recorded"; noticeVersion?: string; at?: string };
  createdAt: string; lastActivityAt: string; nextTaskId?: string; lostReason?: string;
}

interface StudyProfile {
  leadId: string; subject: Field<string>; qualification: Field<string>; institution: Field<string>;
  passingYear: Field<number>; grade: Field<{ score: number; scale: number }>;
  languageTest: Field<{ test: "IELTS" | "PTE" | "none"; score?: number }>;
  budget: Field<{ amount: number; currency: string }>; sponsor: Field<string>;
  bankStatementAvailable: Field<"yes" | "no" | "not_sure">;
}

interface WorkProfile {
  leadId: string; occupation: Field<string>; education: Field<string[]>;
  experience: Field<{ role: string; employer?: string; months?: number }[]>;
  skills: Field<string[]>; preferredIndustry: Field<string>; cvDocumentId?: string;
}

interface Source { id: string; title: string; url: string; checkedOn?: string; status: "verified" | "review_due" | "outdated" | "unverified" }

interface Assessment {
  leadId: string; admission: AssessmentOutcome; visa: AssessmentOutcome; financial: AssessmentOutcome;
  missing: string[]; alternatives: string[]; sourceIds: string[]; generatedAt: string;
  counsellorOutcome?: { by: string; at: string; note: string };
}

interface Message {
  id: string; conversationId: string; author: "visitor" | "ai" | "staff" | "system" | "note";
  text: string; at: string; delivery?: "sending" | "sent" | "delivered" | "read" | "failed"; sourceIds?: string[];
}

interface Conversation {
  id: string; contactId?: string; leadId?: string; channel: Channel; aiState: "active" | "paused";
  summary?: { text: string; confirmedBy?: string; confirmedAt?: string };
}

interface Handoff {
  id: string; conversationId: string; leadId?: string; reason: string; priority: "normal" | "high" | "sensitive";
  status: "new" | "claimed" | "contacted" | "resolved"; assigneeId?: string; createdAt: string;
}

interface IntegrationEvent {
  id: string; operation: string; source: Channel; result: "received" | "processed" | "failed" | "duplicate_ignored" | "retrying";
  idempotencyRef: string; leadId?: string; at: string; error?: string;
}
```

Add matching types for Task, Appointment, ServiceCase, Invoice, Payment, Expense, AuditEvent, User, Role, Notification and the knowledge records.

### 15.3 Adapter

```ts
interface CrmDataAdapter {
  leads: { list(query: LeadQuery): Promise<Page<Lead>>; get(id: string): Promise<Lead>; /* … */ };
  // one namespace per module
}
```

Screens import the interface only. The mock implementation is the single place that knows about fixtures.

---

## 16. Concept screens in the audit PDF: what to build

| PDF concept | CRM scope | Keep | Change |
|---|---|---|---|
| Counsellor lead workspace | **Build** (6.1) | Dark sidebar, gold active item, search top bar, four stat cards, six-column board, right drawer with tabs, next-task card, timeline | Real logo and tokens; dark text on gold; add channel, consent, AI and handoff indicators; add Inbox and other navigation |
| Owner finance and permissions | **Build** (7.1) | Four tinted finance cards, date selector, transactions table, permission matrix, audit notice | Real logo and tokens; remove skyline art and taglines; unify into the one sidebar |
| Study profile check with chat | **Reference only** (website) | Four-step structure: goal, education, English test, budget and timing — mirror it as sections in the lead's Profile tab; "Talk to a counsellor" and "Book consultation" map to handoff and appointment | Do not build the public screen. The concept says not to upload passport or bank documents; the requirements allow a **CV** upload only |
| Public homepage | **Not in scope** | — | — |
| Architecture diagram | **Reference only** | Identity/MFA/roles, tasks, notifications, audit, protected documents, accounting as external source | WordPress box and single-system layout are superseded by section 1.3 |

---

## 17. Build plan and acceptance

Build in this order and report after each step.

1. Project setup, tokens, fonts, UI primitives, and a component gallery route.
2. App shell, navigation, role switcher, auth screens, shared states.
3. Mock types, adapter and fixtures.
4. Overview dashboards.
5. Leads board, table, detail, contacts and duplicates.
6. Tasks, appointments, applications.
7. Inbox, handoffs, AI summary, assessment, CV review.
8. Finance screens.
9. Reports, notifications.
10. Knowledge base, chatbot settings, integrations and logs.
11. Team and access, audit log, settings, profile.
12. Responsive, accessibility and consistency pass.

### Acceptance checklist

- [ ] Every route in section 4.2 exists and is reachable for the right roles in the mock UI.
- [ ] The two CRM concept screens are recognisably reproduced with the section 3 design system.
- [ ] Lead board, drawer, inbox, handoff queue, assessment and CV review work with mock interactions.
- [ ] Every module has loading, empty, error and no-permission states.
- [ ] Works at 360, 768, 1024, 1366 and 1920 widths with no horizontal page scroll.
- [ ] Keyboard-only use works for main flows; contrast meets AA; no white text on gold.
- [ ] No network calls, no secrets, no real personal data, no invented business facts.
- [ ] Type check, lint and production build pass.
- [ ] A short report lists screens built, mock-only behaviour, known gaps and open questions.

**Then stop.** Wait for separate instructions about APIs, backend and business logic.

---

## 18. Open questions for the owner

Build these as editable placeholders; do not decide them.

1. **[PDF]** Is the main offer international education advising or broad visa/immigration consultancy? (The requirements include both study and work.)
2. **[PDF]** Official office address, phone/WhatsApp, email, service countries and hours.
3. **[PDF]** What the free consultation includes, its length and exclusions.
4. **[PDF]** Which profiles the chatbot may compare, and who reviews each source.
5. **[PDF]** Existing CRM or accounting systems, team size and roles. The audit advised testing a configurable CRM before building one; the owner has chosen a separate custom application.
6. **[PDF]** Payment methods, legal entity, currencies and responsible accountant.
7. **[PDF]** Data storage locations and privacy rules (Bangladesh Personal Data Protection Act, 2026, to be confirmed with counsel); retention periods.
8. **[PDF]** Who approves claims, stories, consent wording, promotions and agreements.
9. Final lead stages, lost reasons, assignment rules and response targets.
10. Permission matrix: confirm section 4.3 and resolve its differences from the concept matrix in 7.1.
11. Where the knowledge base is stored (CRM or website backend). This document places its **management screens** in the CRM.
12. The requirements say "CRM availability must not be required for the main CRM application to operate". This is read as: **the website must keep working when the CRM is unavailable**. Please confirm.
13. The chatbot phase numbering differs between the short plan (frontend, then CRM APIs) and the detailed requirements (five phases including AI). Confirm which governs the later work.
14. Should the **United Kingdom** and other countries shown on the website be added to the destination list?
15. CRM domain name, and whether staff accounts are shared with the website admin or separate.
