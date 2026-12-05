import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { accessFor, ModuleKey } from "../access/policy.js";
import { ownRecordsOnly } from "../access/scope.js";
import type { Principal } from "../auth/principal.js";
import type { Executor } from "../database/db.js";
import { activities, leads, users } from "../database/schema.js";
import type { Context, Row } from "./types.js";

export const hasFull = (user: Principal, module: ModuleKey) =>
  accessFor(user.role, module) === "full";

export function requireFull(user: Principal, module: ModuleKey, what: string) {
  if (!hasFull(user, module))
    throw new ForbiddenException(`Your role cannot ${what}.`);
}

/** Counsellors may take work for themselves but not assign it to others. */
export function assertAssignee(user: Principal, id: unknown) {
  if (ownRecordsOnly(user) && id && id !== user.id)
    throw new ForbiddenException("Your role cannot assign work to others.");
}

export async function activeUser(db: Executor, id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  if (row?.status !== "Active")
    throw new BadRequestException("The selected staff member is not active.");
  return row;
}

export async function findLead(db: Executor, id: string) {
  const [row] = await db.select().from(leads).where(eq(leads.id, id));
  if (!row) throw new BadRequestException("The lead does not exist.");
  return row;
}

/** Adds to the person's timeline and marks them as recently active. */
export async function logActivity(
  context: Context,
  leadId: string,
  kind: string,
  text: string,
  caseId?: string | null,
) {
  await context.db.insert(activities).values({
    leadId,
    caseId,
    kind,
    text,
    actor: context.user.name,
    at: context.now,
  });
  await context.db
    .update(leads)
    .set({ lastActivityAt: context.now })
    .where(eq(leads.id, leadId));
}

export const without = (row: Row, ...names: string[]) =>
  Object.fromEntries(Object.entries(row).filter(([k]) => !names.includes(k)));
