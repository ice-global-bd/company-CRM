/**
 * Plain PostgreSQL only, so the database can move between Supabase and any other
 * server. Property names match the frontend's data types.
 */
import { randomUUID } from "node:crypto";
import {
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** Stored as timestamptz, always read back as an ISO 8601 string. */
const time = customType<{ data: string; driverData: string }>({
  dataType: () => "timestamp with time zone",
  fromDriver: (value) => new Date(value).toISOString(),
});

/** Exact decimal in the database, a number in the application. */
const amount = customType<{ data: number; driverData: string }>({
  dataType: () => "numeric(14, 2)",
  fromDriver: (value) => Number(value),
  toDriver: (value) => value.toFixed(2),
});

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => randomUUID());
const now = () => new Date().toISOString();
const stamp = (name: string) => time(name).notNull().$defaultFn(now);
const list = <T>(name: string) =>
  jsonb(name).$type<T[]>().notNull().default([]);

export type Money = { amount: number; currency: string };
export type HistoryEntry = { at: string; text: string; actor?: string };

// --- People and access ------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    role: text("role").notNull(),
    scope: text("scope").notNull().default("Own"),
    mfa: boolean("mfa").notNull().default(false),
    status: text("status").notNull().default("Invited"),
    lastLogin: time("last_login"),
    approvedBy: text("approved_by"),
    reviewDue: boolean("review_due").notNull().default(false),
    /** A small square picture as a data URL, made by the browser. */
    photo: text("photo"),
    passwordHash: text("password_hash"),
    mfaSecret: text("mfa_secret"),
    mfaLastStep: integer("mfa_last_step"),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: time("locked_until"),
    inviteHash: text("invite_hash"),
    inviteExpiresAt: time("invite_expires_at"),
    createdAt: stamp("created_at"),
  },
  (t) => [uniqueIndex("users_email_key").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    tokenHash: text("token_hash").notNull(),
    createdAt: stamp("created_at"),
    expiresAt: time("expires_at").notNull(),
    revokedAt: time("revoked_at"),
    userAgent: text("user_agent"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const audit = pgTable(
  "audit_events",
  {
    id: id(),
    at: stamp("at"),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    object: text("object").notNull(),
    module: text("module").notNull(),
    before: text("before").notNull().default(""),
    after: text("after").notNull().default(""),
    reason: text("reason"),
    source: text("source").notNull().default("user"),
    sensitive: boolean("sensitive").notNull().default(false),
  },
  (t) => [index("audit_at_idx").on(t.at)],
);

// --- Leads and clients ------------------------------------------------------

export const contacts = pgTable("contacts", {
  id: id(),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  email: text("email"),
  language: text("language"),
  channelIdentities: list<{
    channel: string;
    handle: string;
    verified: boolean;
  }>("channel_identities"),
});

export const leads = pgTable(
  "leads",
  {
    id: id(),
    contactId: text("contact_id")
      .notNull()
      .references(() => contacts.id),
    // Copied from the contact and kept in step by the server.
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    type: text("type").notNull(),
    stageId: text("stage_id").notNull().default("new"),
    ownerId: text("owner_id").references(() => users.id),
    destination: text("destination"),
    level: text("level"),
    intake: text("intake"),
    service: text("service"),
    source: text("source").notNull().default("manual"),
    campaign: text("campaign"),
    consent: jsonb("consent")
      .$type<{
        status: string;
        noticeVersion?: string;
        at?: string;
        marketing?: boolean;
      }>()
      .notNull()
      .default({ status: "Not recorded" }),
    createdAt: stamp("created_at"),
    lastActivityAt: stamp("last_activity_at"),
    lostReason: text("lost_reason"),
    fromChatbot: boolean("from_chatbot").notNull().default(false),
    preferredHours: text("preferred_hours"),
    optOut: text("opt_out"),
    clientId: text("client_id"),
  },
  (t) => [
    index("leads_owner_idx").on(t.ownerId),
    index("leads_stage_idx").on(t.stageId),
    index("leads_contact_idx").on(t.contactId),
  ],
);

const leadId = () =>
  text("lead_id")
    .notNull()
    .references(() => leads.id);

export const clients = pgTable(
  "clients",
  {
    id: id(),
    leadId: leadId(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    dateOfBirth: date("date_of_birth", { mode: "string" }),
    nationality: text("nationality"),
    passportNumber: text("passport_number"),
    passportExpiry: time("passport_expiry"),
    address: text("address"),
    emergencyContact: text("emergency_contact"),
    counsellorId: text("counsellor_id")
      .notNull()
      .references(() => users.id),
    teamIds: list<string>("team_ids"),
    priority: text("priority").notNull().default("Normal"),
    status: text("status").notNull().default("Active"),
    since: stamp("since"),
    convertedFromLead: boolean("converted_from_lead").notNull().default(false),
  },
  (t) => [
    uniqueIndex("clients_lead_key").on(t.leadId),
    index("clients_counsellor_idx").on(t.counsellorId),
  ],
);

/** One row per lead; the row id is the lead id. */
export const studyProfiles = pgTable("study_profiles", {
  id: text("id")
    .primaryKey()
    .references(() => leads.id),
  fields: jsonb("fields").$type<Record<string, unknown>>().notNull(),
});

export const workProfiles = pgTable("work_profiles", {
  id: text("id")
    .primaryKey()
    .references(() => leads.id),
  fields: jsonb("fields").$type<Record<string, unknown>>().notNull(),
});

export const visaTypes = pgTable("visa_types", {
  id: text("id").primaryKey(),
  stages: list<string>("stages"),
  requirements: list<{
    id: string;
    label: string;
    category: string;
    required: boolean;
    expires: boolean;
  }>("requirements"),
});

export const cases = pgTable(
  "cases",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    leadId: leadId(),
    category: text("category")
      .notNull()
      .references(() => visaTypes.id),
    serviceType: text("service_type").notNull(),
    country: text("country").notNull(),
    university: text("university"),
    programme: text("programme"),
    stage: text("stage").notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id),
    priority: text("priority").notNull().default("Normal"),
    status: text("status").notNull().default("Active"),
    fee: jsonb("fee").$type<Money>(),
    scope: text("scope"),
    createdAt: stamp("created_at"),
    deadlines: list<{ id: string; label: string; date: string; done: boolean }>(
      "deadlines",
    ),
    history: list<HistoryEntry>("history"),
  },
  (t) => [
    index("cases_client_idx").on(t.clientId),
    index("cases_lead_idx").on(t.leadId),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: id(),
    leadId: leadId(),
    caseId: text("case_id").references(() => cases.id),
    kind: text("kind").notNull(),
    text: text("text").notNull(),
    actor: text("actor").notNull(),
    at: stamp("at"),
  },
  (t) => [index("activities_lead_idx").on(t.leadId)],
);

export const notes = pgTable(
  "notes",
  {
    id: id(),
    leadId: leadId(),
    caseId: text("case_id").references(() => cases.id),
    author: text("author").notNull(),
    text: text("text").notNull(),
    at: stamp("at"),
  },
  (t) => [index("notes_lead_idx").on(t.leadId)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("task"),
    leadId: text("lead_id").references(() => leads.id),
    dueAt: time("due_at").notNull(),
    ownerId: text("owner_id").references(() => users.id),
    priority: text("priority").notNull().default("Normal"),
    method: text("method").notNull().default("Phone"),
    state: text("state").notNull().default("Open"),
    contacted: boolean("contacted").notNull().default(false),
    outcome: text("outcome"),
    notes: text("notes"),
    reminder: text("reminder"),
    repeat: text("repeat"),
    escalation: text("escalation"),
    completedAt: time("completed_at"),
  },
  (t) => [
    index("tasks_owner_idx").on(t.ownerId),
    index("tasks_lead_idx").on(t.leadId),
    index("tasks_due_idx").on(t.dueAt),
  ],
);

export const appointments = pgTable(
  "appointments",
  {
    id: id(),
    leadId: leadId(),
    purpose: text("purpose").notNull(),
    counsellorId: text("counsellor_id")
      .notNull()
      .references(() => users.id),
    start: time("start").notNull(),
    minutes: integer("minutes").notNull(),
    channel: text("channel").notNull(),
    status: text("status").notNull().default("Requested"),
    notes: text("notes"),
    recap: text("recap"),
    cancelReason: text("cancel_reason"),
    history: list<HistoryEntry>("history"),
    /** The website's booking reference, when it was booked there. */
    externalRef: text("external_ref"),
    /** The website's own "last changed", so an older copy never wins. */
    externalUpdatedAt: time("external_updated_at"),
  },
  (t) => [
    index("appointments_counsellor_idx").on(t.counsellorId, t.start),
    uniqueIndex("appointments_external_idx").on(t.externalRef),
  ],
);

// --- Documents --------------------------------------------------------------

export const documents = pgTable(
  "documents",
  {
    id: id(),
    leadId: leadId(),
    clientId: text("client_id").references(() => clients.id),
    caseId: text("case_id").references(() => cases.id),
    requirementId: text("requirement_id"),
    name: text("name").notNull(),
    category: text("category").notNull(),
    description: text("description"),
    type: text("type").notNull(),
    sizeKb: integer("size_kb").notNull(),
    status: text("status").notNull().default("Submitted"),
    expiresAt: time("expires_at"),
    uploadedAt: stamp("uploaded_at"),
    uploadedBy: text("uploaded_by").notNull(),
    uploadedVia: text("uploaded_via").notNull(),
  },
  (t) => [
    index("documents_lead_idx").on(t.leadId),
    index("documents_case_idx").on(t.caseId),
  ],
);

const documentId = () =>
  text("document_id")
    .notNull()
    .references(() => documents.id);

export const documentVersions = pgTable(
  "document_versions",
  {
    documentId: documentId(),
    n: integer("n").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeKb: integer("size_kb").notNull(),
    storageKey: text("storage_key").notNull(),
    sha256: text("sha256").notNull(),
    at: stamp("at"),
    by: text("by").notNull(),
  },
  (t) => [primaryKey({ columns: [t.documentId, t.n] })],
);

export const documentComments = pgTable("document_comments", {
  id: id(),
  documentId: documentId(),
  at: stamp("at"),
  by: text("by").notNull(),
  text: text("text").notNull(),
});

/** Append only. No endpoint changes or removes a row. */
export const documentLog = pgTable(
  "document_log",
  {
    id: id(),
    documentId: documentId(),
    at: stamp("at"),
    by: text("by").notNull(),
    action: text("action").notNull(),
  },
  (t) => [index("document_log_idx").on(t.documentId, t.at)],
);

// --- Counselling ------------------------------------------------------------

export const sources = pgTable("sources", {
  id: id(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  type: text("type").notNull(),
  country: text("country").notNull(),
  checkedOn: time("checked_on"),
  reviewer: text("reviewer"),
  status: text("status").notNull().default("Unverified"),
});

export const assessments = pgTable("assessments", {
  id: id(),
  leadId: leadId(),
  programme: text("programme").notNull(),
  admission: text("admission").notNull(),
  visa: text("visa").notNull(),
  financial: text("financial").notNull(),
  requirements: list<{
    label: string;
    needed: string;
    student: string;
    origin: string;
    result: string;
  }>("requirements"),
  missing: list<string>("missing"),
  alternatives: list<string>("alternatives"),
  sourceIds: list<string>("source_ids"),
  generatedAt: stamp("generated_at"),
  counsellorOutcome: jsonb("counsellor_outcome").$type<{
    by: string;
    at: string;
    note: string;
  }>(),
});

// --- Inbox ------------------------------------------------------------------

/**
 * One WhatsApp number or Facebook page the company uses. The access key is
 * stored encrypted and never returned; `memberIds` are the staff who may read
 * and reply to its conversations.
 */
export const channelAccounts = pgTable(
  "channel_accounts",
  {
    id: id(),
    channel: text("channel").notNull(),
    name: text("name").notNull(),
    /** WhatsApp phone number id, or Facebook page id. */
    externalId: text("external_id").notNull(),
    /** What Meta calls it: the phone number, or the page name. */
    display: text("display"),
    tokenEncrypted: text("token_encrypted").notNull(),
    tokenHint: text("token_hint").notNull(),
    status: text("status").notNull().default("Active"),
    memberIds: list<string>("member_ids"),
    checkedAt: time("checked_at"),
    createdAt: stamp("created_at"),
    createdBy: text("created_by").notNull(),
  },
  (t) => [uniqueIndex("channel_accounts_external_key").on(t.channel, t.externalId)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    leadId: text("lead_id").references(() => leads.id),
    name: text("name").notNull(),
    channel: text("channel").notNull(),
    aiState: text("ai_state").notNull().default("paused"),
    unread: integer("unread").notNull().default(0),
    needsReply: boolean("needs_reply").notNull().default(false),
    lastAt: stamp("last_at"),
    windowNote: text("window_note"),
    summary: jsonb("summary").$type<Record<string, unknown>>(),
    /** The other side's address on the channel: a phone number or page-scoped id. */
    externalRef: text("external_ref"),
    /** When the person last wrote to us. Replies are free for 24 hours after. */
    customerLastAt: time("customer_last_at"),
    /** The company number or page this conversation runs through. */
    accountId: text("account_id").references(() => channelAccounts.id),
  },
  (t) => [
    // The same person writing to two of our numbers is two conversations.
    uniqueIndex("conversations_external_idx").on(
      t.channel,
      t.accountId,
      t.externalRef,
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id),
    author: text("author").notNull(),
    authorName: text("author_name"),
    text: text("text").notNull(),
    at: stamp("at"),
    delivery: text("delivery"),
    sourceIds: list<string>("source_ids"),
    /** The channel's own id for this message, so a repeat is recognised. */
    externalId: text("external_id"),
  },
  (t) => [
    index("messages_conversation_idx").on(t.conversationId, t.at),
    uniqueIndex("messages_external_idx").on(t.externalId),
  ],
);

export const handoffs = pgTable("handoffs", {
  id: id(),
  conversationId: text("conversation_id").references(() => conversations.id),
  leadId: text("lead_id").references(() => leads.id),
  person: text("person").notNull(),
  channel: text("channel").notNull(),
  reason: text("reason").notNull(),
  type: text("type").notNull(),
  destination: text("destination"),
  priority: text("priority").notNull().default("Normal"),
  status: text("status").notNull().default("New"),
  assigneeId: text("assignee_id").references(() => users.id),
  createdAt: stamp("created_at"),
  summary: text("summary").notNull(),
  nextStep: text("next_step").notNull().default(""),
});

// --- Finance. Posted records are never removed or rewritten. ----------------

export const invoices = pgTable(
  "invoices",
  {
    id: id(),
    number: text("number"),
    leadId: leadId(),
    caseId: text("case_id").references(() => cases.id),
    issuedAt: time("issued_at"),
    dueAt: time("due_at").notNull(),
    total: amount("total").notNull(),
    currency: text("currency").notNull(),
    paid: amount("paid").notNull().default(0),
    status: text("status").notNull().default("Draft"),
    description: text("description").notNull(),
    voidReason: text("void_reason"),
    createdBy: text("created_by").notNull(),
  },
  (t) => [uniqueIndex("invoices_number_key").on(t.number)],
);

export const payments = pgTable(
  "payments",
  {
    id: id(),
    invoiceId: text("invoice_id")
      .notNull()
      .references(() => invoices.id),
    at: stamp("at"),
    method: text("method").notNull(),
    reference: text("reference").notNull(),
    amount: amount("amount").notNull(),
    currency: text("currency").notNull(),
    fee: amount("fee").notNull().default(0),
    kind: text("kind").notNull(),
    status: text("status").notNull(),
    reconciled: boolean("reconciled").notNull().default(false),
    receiptNo: text("receipt_no"),
    reason: text("reason"),
    /** The payment a refund or reversal answers. */
    originalId: text("original_id"),
    createdBy: text("created_by").notNull(),
  },
  (t) => [
    index("payments_invoice_idx").on(t.invoiceId),
    uniqueIndex("payments_receipt_key").on(t.receiptNo),
  ],
);

export const expenses = pgTable("expenses", {
  id: id(),
  at: stamp("at"),
  category: text("category").notNull(),
  vendor: text("vendor").notNull(),
  purpose: text("purpose").notNull(),
  amount: amount("amount").notNull(),
  currency: text("currency").notNull(),
  evidence: text("evidence"),
  submitterId: text("submitter_id")
    .notNull()
    .references(() => users.id),
  approverId: text("approver_id").references(() => users.id),
  status: text("status").notNull().default("Submitted"),
  reason: text("reason"),
});

export const statementLines = pgTable("statement_lines", {
  id: id(),
  at: time("at").notNull(),
  line: text("line").notNull(),
  amount: amount("amount").notNull(),
  currency: text("currency").notNull(),
  matched: text("matched").references(() => payments.id),
  difference: jsonb("difference").$type<Money>(),
  state: text("state").notNull().default("Unmatched"),
});

export const counters = pgTable("counters", {
  name: text("name").primaryKey(),
  value: integer("value").notNull(),
});

// --- Content, settings and integrations -------------------------------------

export const knowledge = pgTable("knowledge", {
  id: id(),
  section: text("section").notNull(),
  title: text("title").notNull(),
  country: text("country").notNull(),
  status: text("status").notNull().default("Unverified"),
  workflow: text("workflow").notNull().default("Draft"),
  lastVerified: time("last_verified"),
  reviewer: text("reviewer"),
  sourceUrl: text("source_url"),
  details: jsonb("details").$type<Record<string, string>>().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    href: text("href").notNull(),
    at: stamp("at"),
    priority: text("priority").notNull().default("Daily digest"),
    read: boolean("read").notNull().default(false),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.at)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: stamp("updated_at"),
  updatedBy: text("updated_by").notNull(),
});

export const apiClients = pgTable(
  "api_clients",
  {
    id: id(),
    name: text("name").notNull(),
    scopes: list<string>("scopes"),
    createdAt: stamp("created_at"),
    lastUsedAt: time("last_used_at"),
    masked: text("masked").notNull(),
    keyHash: text("key_hash").notNull(),
    status: text("status").notNull().default("Active"),
  },
  (t) => [uniqueIndex("api_clients_key").on(t.keyHash)],
);

export const events = pgTable(
  "integration_events",
  {
    id: id(),
    apiClientId: text("api_client_id").references(() => apiClients.id),
    operation: text("operation").notNull(),
    source: text("source").notNull(),
    result: text("result").notNull(),
    idempotencyRef: text("idempotency_ref").notNull(),
    leadId: text("lead_id"),
    at: stamp("at"),
    durationMs: integer("duration_ms").notNull().default(0),
    error: text("error"),
  },
  (t) => [index("events_at_idx").on(t.at)],
);

/** Remembers the answer to each write request so a repeat is not applied twice. */
export const idempotency = pgTable(
  "idempotency_keys",
  {
    apiClientId: text("api_client_id")
      .notNull()
      .references(() => apiClients.id),
    key: text("key").notNull(),
    requestHash: text("request_hash").notNull(),
    response: jsonb("response").$type<unknown>(),
    createdAt: stamp("created_at"),
  },
  (t) => [primaryKey({ columns: [t.apiClientId, t.key] })],
);

export const failures = pgTable("failures", {
  id: id(),
  reason: text("reason").notNull(),
  attempts: integer("attempts").notNull().default(1),
  firstSeen: stamp("first_seen"),
  lastSeen: stamp("last_seen"),
  state: text("state").notNull().default("Failed"),
});

export const answers = pgTable("answer_samples", {
  id: id(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  rating: text("rating"),
  comment: text("comment"),
});

// --- Client portal ----------------------------------------------------------

/**
 * A client's own sign-in to see how their applications are progressing.
 * Kept apart from staff accounts: a portal session can never reach a staff route.
 */
export const portalAccounts = pgTable(
  "portal_accounts",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    /** Invited (no password yet), Active or Disabled. */
    status: text("status").notNull().default("Invited"),
    inviteHash: text("invite_hash"),
    inviteExpiresAt: time("invite_expires_at"),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: time("locked_until"),
    lastLogin: time("last_login"),
    createdAt: stamp("created_at"),
    createdBy: text("created_by").notNull(),
  },
  (t) => [
    uniqueIndex("portal_accounts_client_key").on(t.clientId),
    uniqueIndex("portal_accounts_email_key").on(t.email),
  ],
);

export const portalSessions = pgTable(
  "portal_sessions",
  {
    id: id(),
    accountId: text("account_id")
      .notNull()
      .references(() => portalAccounts.id),
    tokenHash: text("token_hash").notNull(),
    createdAt: stamp("created_at"),
    expiresAt: time("expires_at").notNull(),
    revokedAt: time("revoked_at"),
  },
  (t) => [index("portal_sessions_account_idx").on(t.accountId)],
);
