/** Record scope: counsellors see their own and unassigned records only. */
import { ForbiddenException } from "@nestjs/common";
import { eq, SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Principal } from "../auth/principal.js";
import type { Executor } from "../database/db.js";
import { clients, leads } from "../database/schema.js";

export const ownRecordsOnly = (user: Principal) => user.role === "counsellor";

const teamMember = (user: Principal) =>
  sql`${clients.teamIds} @> ${JSON.stringify([user.id])}::jsonb`;

/** Ids of the person records this user may open. */
export function visibleLeadIds(user: Principal): SQL {
  return sql`(
    select ${leads.id} from ${leads}
      where ${leads.ownerId} = ${user.id}
        or (${leads.ownerId} is null and ${leads.clientId} is null)
    union
    select ${clients.leadId} from ${clients}
      where ${clients.counsellorId} = ${user.id} or ${teamMember(user)}
  )`;
}

export function byLead(column: AnyPgColumn) {
  return (user: Principal) =>
    ownRecordsOnly(user)
      ? sql`${column} in ${visibleLeadIds(user)}`
      : undefined;
}

export const ownClients = (user: Principal) =>
  ownRecordsOnly(user)
    ? sql`(${clients.counsellorId} = ${user.id} or ${teamMember(user)})`
    : undefined;

/** Refuses a write against a person the user may not open. */
export async function assertLead(
  db: Executor,
  user: Principal,
  leadId: string | null | undefined,
) {
  if (!ownRecordsOnly(user)) return;
  const scope = byLead(leads.id)(user) as SQL;
  const rows = leadId
    ? await db
        .select({ id: leads.id })
        .from(leads)
        .where(sql`${eq(leads.id, leadId)} and ${scope}`)
    : [];
  if (!rows.length)
    throw new ForbiddenException("This record is outside your own records.");
}
