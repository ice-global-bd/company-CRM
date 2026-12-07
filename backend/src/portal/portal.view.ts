import { NotFoundException } from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import type { Executor } from "../database/db.js";
import { cases, clients, users, visaTypes } from "../database/schema.js";

export interface Milestone {
  name: string;
  state: "done" | "current" | "upcoming";
  /** Done: when it finished. Current: since when. Unknown dates are left out. */
  at?: string;
}

/**
 * Everything a client sees about their own applications, and nothing more:
 * no notes, documents, money, staff comments or decision details. Staff
 * preview exactly this.
 */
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
    milestones: Milestone[];
  }[];
}

/** "Stage changed from A to B" (server) or "Stage changed to B" (older records). */
const reached = /^Stage changed (?:from .+ )?to (.+)$/;

/** The latest of several ISO dates (they sort as text). */
const latest = (dates: string[]) => [...dates].sort().at(-1) ?? "";

export function milestones(
  stages: string[],
  current: string,
  history: { at: string; text: string }[],
  openedAt: string,
  completed: boolean,
): Milestone[] {
  const dates = new Map<string, string>();
  for (const entry of history) {
    const stage = reached.exec(entry.text)?.[1];
    if (stage) dates.set(stage, entry.at);
  }
  if (stages[0] && !dates.has(stages[0])) dates.set(stages[0], openedAt);
  const at = stages.indexOf(current);
  return stages.map((name, i) => {
    const state =
      i < at || (completed && i === at)
        ? "done"
        : i === at
          ? "current"
          : "upcoming";
    // Done: when the next step reached began (steps can be skipped).
    // Current: since when. Upcoming: no date.
    const when =
      state === "done"
        ? stages
            .slice(i + 1)
            .map((s) => dates.get(s))
            .find(Boolean)
        : state === "current"
          ? dates.get(name)
          : undefined;
    return when ? { name, state, at: when } : { name, state };
  });
}

export async function portalView(
  db: Executor,
  clientId: string,
): Promise<PortalView> {
  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId));
  if (!client) throw new NotFoundException("Not found.");
  const [counsellor] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, client.counsellorId));
  const rows = await db
    .select()
    .from(cases)
    .where(eq(cases.clientId, clientId));
  const types = rows.length
    ? await db
        .select()
        .from(visaTypes)
        .where(
          inArray(
            visaTypes.id,
            rows.map((r) => r.category),
          ),
        )
    : [];
  const applications = rows
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((row) => {
      const stages = types.find((t) => t.id === row.category)?.stages ?? [
        row.stage,
      ];
      const updatedAt = latest([
        row.createdAt,
        ...row.history.map((h) => h.at),
      ]);
      return {
        id: row.id,
        title: `${row.serviceType}, ${row.country}`,
        detail:
          [row.university, row.programme].filter(Boolean).join(", ") ||
          undefined,
        status: row.status,
        stage: row.stage,
        startedAt: row.createdAt,
        updatedAt,
        milestones: milestones(
          stages,
          row.stage,
          row.history,
          row.createdAt,
          row.status === "Completed",
        ),
      };
    });
  return {
    client: { fullName: client.fullName },
    counsellor: counsellor?.name ?? "Your counsellor",
    updatedAt: latest([client.since, ...applications.map((a) => a.updatedAt)]),
    applications,
  };
}
