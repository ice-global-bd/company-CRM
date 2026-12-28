/** Frontend data shapes for the mock phase. They are NOT an API contract. */
export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "ai";
export type RoleId =
  | "owner"
  | "sysadmin"
  | "ops"
  | "counsellor"
  | "finance"
  | "marketing"
  | "reviewer";
export type Channel =
  | "web_chat"
  | "whatsapp"
  | "messenger"
  | "instagram"
  | "web_form"
  | "manual"
  | "other";
export type EnquiryType = "study" | "work" | "general";
export type Origin =
  | "self_reported"
  | "cv_extracted"
  | "ai_summary"
  | "staff_verified";
export type AssessmentOutcome =
  | "Possible match"
  | "Needs counsellor review"
  | "Not enough information";

export interface Field<T> {
  value: T | null;
  origin: Origin;
  updatedAt: string;
}

export interface Money {
  amount: number;
  currency: string;
}

export interface Consent {
  status: "Given" | "Withdrawn" | "Not recorded";
  noticeVersion?: string;
  at?: string;
  marketing?: boolean;
}

export interface Contact {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  language?: "en" | "bn";
  channelIdentities: { channel: Channel; handle: string; verified: boolean }[];
}

export interface Lead {
  id: string;
  contactId: string;
  /** fullName, phone and email are view fields joined from Contact. */
  fullName: string;
  phone?: string;
  email?: string;
  type: EnquiryType;
  stageId: string;
  ownerId?: string;
  destination?: string;
  level?: string;
  intake?: string;
  service?: string;
  source: Channel;
  campaign?: string;
  consent: Consent;
  createdAt: string;
  lastActivityAt: string;
  lostReason?: string;
  fromChatbot?: boolean;
  preferredHours?: string;
  optOut?: string;
  /** Set once the lead has been converted. The lead record is then history. */
  clientId?: string;
}

export type VisaCategoryId =
  | "business"
  | "student"
  | "tourist"
  | "work"
  | "family"
  | "nomad";

export interface VisaRequirement {
  id: string;
  label: string;
  category: string;
  required: boolean;
  expires: boolean;
}

export interface VisaType {
  id: VisaCategoryId;
  stages: string[];
  requirements: VisaRequirement[];
}

export interface Client {
  id: string;
  /** The person record that tasks, appointments and history are attached to. */
  leadId: string;
  fullName: string;
  phone?: string;
  email?: string;
  dateOfBirth?: string;
  nationality?: string;
  passportNumber?: string;
  passportExpiry?: string;
  address?: string;
  emergencyContact?: string;
  counsellorId: string;
  teamIds: string[];
  priority: "Low" | "Normal" | "High";
  status: "Active" | "On hold" | "Completed" | "Closed";
  since: string;
  convertedFromLead: boolean;
}

export interface StudyProfile {
  id: string;
  subject: Field<string>;
  university: Field<string>;
  qualification: Field<string>;
  institution: Field<string>;
  passingYear: Field<number>;
  grade: Field<{ score: number; scale: number }>;
  languageTest: Field<{ test: "IELTS" | "PTE" | "none"; score?: number }>;
  budget: Field<Money>;
  sponsor: Field<string>;
  bankStatementAvailable: Field<"yes" | "no" | "not_sure">;
}

export interface WorkProfile {
  id: string;
  occupation: Field<string>;
  education: Field<string[]>;
  experience: Field<{ role: string; employer?: string; months?: number }[]>;
  skills: Field<string[]>;
  preferredIndustry: Field<string>;
}

export interface Activity {
  id: string;
  leadId: string;
  caseId?: string;
  kind:
    | "created"
    | "reply"
    | "stage"
    | "task"
    | "booking"
    | "handoff"
    | "integration"
    | "document"
    | "counselling";
  text: string;
  actor: string;
  at: string;
}

export interface Note {
  id: string;
  leadId: string;
  caseId?: string;
  author: string;
  text: string;
  at: string;
}

export interface Task {
  id: string;
  title: string;
  kind: "task" | "follow_up";
  leadId?: string;
  dueAt: string;
  ownerId?: string;
  priority: "Low" | "Normal" | "High";
  method: string;
  state: "Open" | "Waiting for client" | "Done";
  contacted: boolean;
  outcome?: string;
  notes?: string;
  reminder?: string;
  repeat?: string;
  escalation?: string;
  completedAt?: string;
}

export interface Appointment {
  id: string;
  leadId: string;
  purpose: string;
  counsellorId: string;
  start: string;
  minutes: number;
  channel: string;
  status:
    | "Requested"
    | "Confirmed"
    | "Rescheduled"
    | "Cancelled"
    | "No-show"
    | "Attended";
  notes?: string;
  recap?: string;
  cancelReason?: string;
  history: { at: string; text: string }[];
  /** The website's booking reference: it is changed on the website, not here. */
  externalRef?: string;
}

/** One visa application. A client may have several. */
export interface ServiceCase {
  id: string;
  clientId: string;
  leadId: string;
  category: VisaCategoryId;
  serviceType: string;
  country: string;
  university?: string;
  programme?: string;
  stage: string;
  ownerId: string;
  priority: "Low" | "Normal" | "High";
  status: "Active" | "On hold" | "Completed" | "Withdrawn";
  fee?: Money;
  scope?: string;
  createdAt: string;
  deadlines: { id: string; label: string; date: string; done: boolean }[];
  history: { at: string; text: string; actor: string }[];
}

export interface ExtractedField {
  id: string;
  section: string;
  label: string;
  value: string;
  confidence: "High" | "Medium" | "Low";
  state: "Pending" | "Confirmed" | "Rejected";
}

export type ReviewStatus =
  | "Submitted"
  | "Under review"
  | "Needs correction"
  | "Rejected"
  | "Approved";

export interface DocumentVersion {
  n: number;
  fileName: string;
  sizeKb: number;
  at: string;
  by: string;
  /** In-memory address of an uploaded file. Demo records generate a sample. */
  url?: string;
}

export interface CrmDocument {
  id: string;
  leadId: string;
  clientId?: string;
  caseId?: string;
  requirementId?: string;
  name: string;
  category: string;
  description?: string;
  type: "pdf" | "image" | "docx";
  sizeKb: number;
  status: ReviewStatus;
  expiresAt?: string;
  uploadedAt: string;
  uploadedBy: string;
  uploadedVia: string;
  versions: DocumentVersion[];
  comments: { at: string; by: string; text: string }[];
  log: { at: string; by: string; action: string }[];
  extractionState?: string;
  extracted?: ExtractedField[];
}

export interface Source {
  id: string;
  title: string;
  url: string;
  type: "government" | "university" | "other";
  country: string;
  checkedOn?: string;
  reviewer?: string;
  status: "Verified" | "Due for review" | "Outdated" | "Unverified";
}

export interface Assessment {
  id: string;
  leadId: string;
  programme: string;
  admission: AssessmentOutcome;
  visa: AssessmentOutcome;
  financial: AssessmentOutcome;
  requirements: {
    label: string;
    needed: string;
    student: string;
    origin: Origin;
    result: string;
  }[];
  missing: string[];
  alternatives: string[];
  sourceIds: string[];
  generatedAt: string;
  counsellorOutcome?: { by: string; at: string; note: string };
}

export interface Message {
  id: string;
  conversationId: string;
  author: "visitor" | "ai" | "staff" | "system" | "note";
  authorName?: string;
  text: string;
  at: string;
  delivery?: "sending" | "sent" | "delivered" | "read" | "failed";
  sourceIds?: string[];
}

export interface Conversation {
  id: string;
  leadId?: string;
  name: string;
  channel: Channel;
  /** The company WhatsApp number or Facebook page it runs through. */
  accountId?: string;
  aiState: "active" | "paused";
  unread: number;
  needsReply: boolean;
  lastAt: string;
  windowNote?: string;
  summary?: {
    goal: string;
    facts: string[];
    missing: string[];
    asked: string[];
    next: string;
    state: "unconfirmed" | "confirmed" | "discarded";
    confirmedBy?: string;
    confirmedAt?: string;
    edited?: string;
  };
}

export interface Handoff {
  id: string;
  conversationId: string;
  leadId?: string;
  person: string;
  channel: Channel;
  reason: string;
  type: EnquiryType;
  destination?: string;
  priority: "Normal" | "High" | "Sensitive";
  status: "New" | "Claimed" | "Contacted" | "Resolved";
  assigneeId?: string;
  createdAt: string;
  summary: string;
  nextStep: string;
}

export interface Invoice {
  id: string;
  number: string;
  leadId: string;
  caseId?: string;
  issuedAt?: string;
  dueAt: string;
  total: Money;
  paid: number;
  status:
    | "Draft"
    | "Issued"
    | "Partly paid"
    | "Completed"
    | "Overdue"
    | "Voided";
  description: string;
  voidReason?: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  at: string;
  method: string;
  reference: string;
  amount: Money;
  fee: number;
  kind: "Payment" | "Refund" | "Reversal";
  status: "Pending" | "Completed" | "Failed" | "Reversed";
  reconciled: boolean;
  receiptNo?: string;
  reason?: string;
}

export interface Expense {
  id: string;
  at: string;
  category: string;
  vendor: string;
  purpose: string;
  amount: Money;
  evidence?: string;
  submitterId: string;
  approverId?: string;
  status: "Submitted" | "Approved" | "Rejected";
  reason?: string;
}

export interface StatementLine {
  id: string;
  at: string;
  line: string;
  matched?: string;
  difference?: Money;
  state: "Matched" | "Unmatched" | "Difference";
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  scope: "Own" | "Team" | "All";
  mfa: boolean;
  status: "Active" | "Invited" | "Suspended" | "Deactivated";
  lastLogin?: string;
  approvedBy?: string;
  reviewDue?: boolean;
  /** A small square picture as a data URL. */
  photo?: string;
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  action: string;
  object: string;
  before: string;
  after: string;
  reason?: string;
  source: "user" | "system" | "chatbot" | "integration";
  sensitive?: boolean;
}

export interface Notification {
  id: string;
  title: string;
  href: string;
  at: string;
  priority: "Immediate" | "Daily digest";
  read: boolean;
}

export interface KnowledgeRecord {
  id: string;
  section: string;
  title: string;
  country: string;
  status: "Verified" | "Due for review" | "Outdated" | "Unverified";
  workflow: "Draft" | "In review" | "Published" | "Archived";
  lastVerified?: string;
  reviewer?: string;
  sourceUrl?: string;
  details: Record<string, string>;
}

export interface Connection {
  id: string;
  name: string;
  status: "Not configured" | "Connected" | "Degraded" | "Down";
  lastEventAt?: string;
  errors: number;
}

export interface ApiClient {
  id: string;
  name: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt?: string;
  masked: string;
  status: "Active" | "Revoked";
}

export interface IntegrationEvent {
  id: string;
  operation: string;
  source: Channel;
  result:
    | "Received"
    | "Processed"
    | "Failed"
    | "Duplicate ignored"
    | "Retrying – reported by website";
  idempotencyRef: string;
  leadId?: string;
  at: string;
  durationMs: number;
  error?: string;
}

export interface Failure {
  id: string;
  reason: string;
  attempts: number;
  firstSeen: string;
  lastSeen: string;
  state: "Failed" | "Pending" | "Resolved" | "Discarded";
}

export interface AnswerSample {
  id: string;
  question: string;
  answer: string;
  rating?: string;
  comment?: string;
}

export interface CrmRecords {
  contacts: Contact;
  leads: Lead;
  studyProfiles: StudyProfile;
  workProfiles: WorkProfile;
  clients: Client;
  visaTypes: VisaType;
  activities: Activity;
  notes: Note;
  tasks: Task;
  appointments: Appointment;
  cases: ServiceCase;
  documents: CrmDocument;
  sources: Source;
  assessments: Assessment;
  conversations: Conversation;
  messages: Message;
  handoffs: Handoff;
  invoices: Invoice;
  payments: Payment;
  expenses: Expense;
  statementLines: StatementLine;
  users: User;
  audit: AuditEvent;
  notifications: Notification;
  knowledge: KnowledgeRecord;
  connections: Connection;
  apiClients: ApiClient;
  events: IntegrationEvent;
  failures: Failure;
  answers: AnswerSample;
}

export type ResourceName = keyof CrmRecords;

// --- Client portal ----------------------------------------------------------

export interface PortalMilestone {
  name: string;
  state: "done" | "current" | "upcoming";
  /** Done: when it finished. Current: since when. Unknown dates are left out. */
  at?: string;
}

/** Exactly what a client sees about their own applications. */
export interface PortalView {
  client: { fullName: string };
  counsellor: string;
  updatedAt: string;
  applications: {
    id: string;
    title: string;
    detail?: string;
    status: string;
    stage: string;
    startedAt: string;
    updatedAt: string;
    milestones: PortalMilestone[];
  }[];
}

export interface PortalAccount {
  email: string;
  /** Invited (no password yet), Active or Disabled. */
  status: "Invited" | "Active" | "Disabled";
  lastLogin?: string;
  createdAt: string;
  createdBy: string;
  linkExpiresAt?: string;
}

// --- WhatsApp numbers and Facebook pages ------------------------------------

export interface ChannelAccount {
  id: string;
  channel: "whatsapp" | "messenger" | "instagram";
  name: string;
  /** WhatsApp phone number id, Facebook page id or Instagram account id. */
  externalId: string;
  /** What Meta calls it: the phone number, or the page name. */
  display?: string;
  /** The end of the access key, for recognising it. The key itself never leaves the server. */
  tokenHint: string;
  status: "Active" | "Paused";
  memberIds: string[];
  checkedAt?: string;
  createdAt: string;
  createdBy: string;
}

/** Where each Meta app value comes from: the server's settings, this page, or nowhere yet. */
export type MetaValueSource = "server" | "saved" | "missing";

export interface ChannelsView {
  meta: {
    appSecret: MetaValueSource;
    verifyToken: MetaValueSource;
    webhookPath: string;
  };
  accounts: ChannelAccount[];
}

// --- AI replies ---------------------------------------------------------------

export type AiBlockReason = "credit" | "key" | "model" | "errors";

export interface AiSettings {
  enabled: boolean;
  provider: "anthropic" | "gemini";
  model: string;
  hasKey: boolean;
  /** The last characters of the saved key. The key itself never leaves the server. */
  keyHint?: string;
  mode: "after_hours" | "always";
  office: { days: number[]; start: string; end: string; timeZone: string };
  resumeAfterHours: number;
  maxPerConversationPerDay: number;
  maxPerDay: number;
  delaySeconds: number;
  instructions: string;
  closedMessage: string;
  firstReplyNote: string;
  state: {
    blocked?: { reason: AiBlockReason; message: string; at: string };
    failures: number;
    lastError?: { at: string; message: string };
    lastOkAt?: string;
  };
  stats: { today: number; week: number };
}

/** What staff in the Inbox need to know. */
export interface AiStatus {
  enabled: boolean;
  state: "off" | "working" | "stopped";
  reason?: AiBlockReason;
  message?: string;
}
