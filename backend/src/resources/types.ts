import type { SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { ModuleKey } from "../access/policy.js";
import type { Principal } from "../auth/principal.js";
import type { Executor } from "../database/db.js";
import type { MessagingService } from "../messaging/messaging.service.js";

// biome-ignore lint/suspicious/noExplicitAny: one engine serves every table.
export type Row = Record<string, any>;

export interface Context {
  db: Executor;
  user: Principal;
  now: string;
  /** Sends replies on WhatsApp and Messenger. Absent outside the resource engine. */
  messaging?: Pick<MessagingService, "canSend" | "deliver">;
  /** Work to do once the record is safely saved, such as calling an outside service. */
  later?: (() => Promise<void>)[];
}

export interface ResourceDefinition {
  /** URL segment, for example `study-profiles`. */
  path: string;
  table: PgTable;
  /** Module whose "read" permission opens the resource. */
  module: ModuleKey;
  /** Module checked for writes, when different. */
  writeModule?: ModuleKey;
  /** Request classes. Without one, that operation does not exist. */
  create?: new () => object;
  update?: new () => object;
  search?: string[];
  sort: [field: string, direction: "asc" | "desc"];
  /** Columns that are never returned, searched, filtered or sorted. */
  hidden?: string[];
  /** Filters whose meaning is not a plain column match. */
  filters?: Record<string, (value: string) => SQL | undefined>;
  /** Keeps a user to the records they may open. */
  scope?: (user: Principal) => SQL | undefined;
  /** Further columns this user may neither see nor query. */
  withheld?: (user: Principal) => string[];
  /** Shapes rows for the response. */
  present?: (rows: Row[], context: Context) => Row[] | Promise<Row[]>;
  beforeCreate?: (input: Row, context: Context) => Row | Promise<Row>;
  beforeUpdate?: (
    patch: Row,
    current: Row,
    context: Context,
  ) => Row | Promise<Row>;
  afterCreate?: (row: Row, context: Context) => Promise<void>;
  afterUpdate?: (row: Row, previous: Row, context: Context) => Promise<void>;
  /** False where the text itself is private and should not enter the audit log. */
  auditValues?: boolean;
  sensitive?: boolean;
}
