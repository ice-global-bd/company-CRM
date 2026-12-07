/** Things staff do that are more than creating or changing one record. */
import type { RoleAccessChanges } from "@/config/roles";
import type {
  ApiClient,
  Client,
  CrmDocument,
  DocumentVersion,
  Payment,
  ReviewStatus,
  RoleId,
  User,
  VisaCategoryId,
} from "../types";

export interface CaseInput {
  category: VisaCategoryId;
  country: string;
  serviceType: string;
  programme?: string;
  /** Target submission date, ISO 8601. */
  deadline?: string;
}

export interface PersonInput {
  fullName: string;
  phone?: string;
  email?: string;
}

export interface ClientInput extends PersonInput {
  counsellorId: string;
  priority: Client["priority"];
  case: CaseInput;
}

export interface UploadInput {
  leadId: string;
  clientId?: string;
  caseId?: string;
  requirementId?: string;
  name: string;
  category: string;
  description?: string;
  expiresAt?: string;
}

export interface InviteInput {
  name: string;
  email: string;
  role: RoleId;
  scope: User["scope"];
  reason?: string;
}

/** A one-time link to pass on, when there is one. */
/** Who may open what: the defaults, the cells nobody may change, and the owner's changes. */
export interface RoleAccessView {
  roles: RoleId[];
  modules: string[];
  defaults: Record<string, Record<string, "full" | "limited" | "none">>;
  locked: Record<string, string[]>;
  changes: RoleAccessChanges;
}

/** Whether each technical setting is in place. Secrets are reported as set or not set only. */
export interface SystemStatus {
  environment: string;
  database: string;
  databaseSsl: boolean;
  autoMigrate: boolean;
  fileStorage: string;
  apiDocumentation: boolean;
  allowedOrigins: string[];
  baseCurrency: string;
  secrets: Record<string, boolean>;
  webhookPath: string;
  graphVersion: string;
}

export interface Link {
  link?: string;
}

export interface CrmActions {
  convertLead(
    leadId: string,
    input: ClientInput,
  ): Promise<{ clientId: string }>;
  addClient(input: ClientInput): Promise<{ clientId: string }>;
  openCase(
    client: Pick<Client, "id" | "leadId">,
    input: CaseInput & { ownerId: string; priority: Client["priority"] },
  ): Promise<{ id: string }>;

  uploadDocument(input: UploadInput, file: File): Promise<void>;
  replaceDocument(doc: CrmDocument, file: File): Promise<void>;
  reviewDocument(
    doc: CrmDocument,
    status: ReviewStatus,
    reason?: string,
  ): Promise<void>;
  commentDocument(doc: CrmDocument, text: string): Promise<void>;
  /** Opening or downloading a document is itself recorded. */
  recordDocumentAccess(doc: CrmDocument, action: string): Promise<void>;
  /** An address the browser can show or download. Empty if there is no file. */
  documentUrl(
    doc: CrmDocument,
    version: DocumentVersion,
    use: "preview" | "download",
  ): Promise<string>;

  refundPayment(
    payment: Payment,
    amount: number,
    reason: string,
  ): Promise<void>;
  reversePayment(payment: Payment, reason: string): Promise<void>;

  inviteStaff(input: InviteInput): Promise<Link>;
  changeAccess(
    user: User,
    patch: Partial<Pick<User, "role" | "scope" | "status" | "reviewDue">>,
    reason: string,
  ): Promise<void>;
  resetAccess(user: User, reason: string): Promise<Link>;

  createApiClient(name: string, scopes: string[]): Promise<{ key: string }>;

  roleAccess(): Promise<RoleAccessView>;
  saveRoleAccess(
    changes: RoleAccessChanges,
    reason: string,
  ): Promise<RoleAccessView>;
  /** Null in the demonstration, which has no server. */
  systemStatus(): Promise<SystemStatus | null>;
  rotateApiClient(client: ApiClient): Promise<{ key: string }>;
}
