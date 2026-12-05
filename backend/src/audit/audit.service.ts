import { Injectable } from "@nestjs/common";
import type { ModuleKey } from "../access/policy.js";
import type { Executor } from "../database/db.js";
import { audit } from "../database/schema.js";

export interface AuditEntry {
  actor: string;
  action: string;
  object: string;
  module: ModuleKey;
  before?: unknown;
  after?: unknown;
  reason?: string;
  source?: "user" | "system" | "chatbot" | "integration";
  sensitive?: boolean;
}

/** Fields whose values are never copied into the log. */
const secret = new Set([
  "passportNumber",
  "dateOfBirth",
  "address",
  "emergencyContact",
  "passwordHash",
  "mfaSecret",
  "keyHash",
  "inviteHash",
]);

function describe(value: unknown) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value.slice(0, 1000);
  return JSON.stringify(value, (key, v) =>
    secret.has(key) && v ? "[hidden]" : v,
  ).slice(0, 1000);
}

/** Append only: nothing in the application updates or deletes a row. */
@Injectable()
export class AuditService {
  /** Pass the open transaction so the log and the change succeed together. */
  async record(db: Executor, entry: AuditEntry) {
    await db.insert(audit).values({
      actor: entry.actor,
      action: entry.action,
      object: entry.object,
      module: entry.module,
      before: describe(entry.before),
      after: describe(entry.after),
      reason: entry.reason,
      source: entry.source ?? "user",
      sensitive: entry.sensitive ?? false,
    });
  }
}
