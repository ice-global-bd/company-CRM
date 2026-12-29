/** Things staff do that are more than creating or changing one record. */
import type { RoleAccessChanges } from "@/config/roles";
import type {
  AiSettings,
  AiStatus,
  ApiClient,
  ChannelAccount,
  ChannelsView,
  Client,
  CrmDocument,
  DocumentVersion,
  Payment,
  PortalAccount,
  PortalView,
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
  /** Every category name already given to a document, for reuse. */
  documentCategories(): Promise<string[]>;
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
  /** The signed-in person's own photo. Null removes it. */
  setPhoto(userId: string, photo: string | null): Promise<void>;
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

  /** A client's portal access, and exactly what they see there. */
  portalStatus(
    clientId: string,
  ): Promise<{ account: PortalAccount | null; view: PortalView }>;
  /** Creates access or a new password link; the link is handed to the client. */
  portalLink(
    clientId: string,
    email: string,
  ): Promise<{ link: string; expiresAt: string }>;
  portalDisable(clientId: string): Promise<void>;

  /** WhatsApp numbers and Facebook pages, and the Meta app values. */
  channels(): Promise<ChannelsView>;
  /** Checked with Meta before it is saved. */
  addChannel(input: ChannelInput): Promise<ChannelAccount>;
  updateChannel(id: string, patch: ChannelPatch): Promise<ChannelAccount>;
  checkChannel(id: string): Promise<ChannelAccount>;
  saveMetaApp(input: {
    appSecret?: string;
    verifyToken?: string;
  }): Promise<ChannelsView["meta"]>;
  /** AI replies on the messaging channels. The key is sent once and never returned. */
  aiSettings(): Promise<AiSettings>;
  saveAiSettings(
    patch: Partial<
      Omit<AiSettings, "hasKey" | "keyHint" | "state" | "stats" | "office">
    > & { apiKey?: string; office?: Partial<AiSettings["office"]> },
  ): Promise<AiSettings>;
  /** A tiny real request, so a wrong key or missing credit shows now. */
  checkAi(): Promise<
    { ok: true } | { ok: false; kind: string; message: string }
  >;
  aiStatus(): Promise<AiStatus>;
  /** The numbers and pages the signed-in person works on. */
  myChannels(): Promise<
    Pick<ChannelAccount, "id" | "channel" | "name" | "display" | "status">[]
  >;
}

export interface ChannelInput {
  channel: ChannelAccount["channel"];
  name: string;
  externalId: string;
  /** WhatsApp only: the business account the number belongs to. */
  businessAccountId?: string;
  token: string;
  memberIds: string[];
}

export interface ChannelPatch {
  name?: string;
  token?: string;
  status?: ChannelAccount["status"];
  memberIds?: string[];
}
