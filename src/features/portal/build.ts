import type {
  Client,
  PortalMilestone,
  PortalView,
  ServiceCase,
  User,
  VisaType,
} from "@/data/types";

/**
 * The demonstration's copy of the server's portal view
 * (backend/src/portal/portal.view.ts). Keep the two in step.
 */

const reached = /^Stage changed (?:from .+ )?to (.+)$/;

/** The latest of several ISO dates (they sort as text). */
const latest = (dates: string[]) => [...dates].sort().at(-1) ?? "";

export function milestones(
  stages: string[],
  current: string,
  history: { at: string; text: string }[],
  openedAt: string,
  completed: boolean,
): PortalMilestone[] {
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

export function buildPortalView(
  client: Client,
  cases: ServiceCase[],
  types: VisaType[],
  users: User[],
): PortalView {
  const applications = cases
    .filter((c) => c.clientId === client.id)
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
    counsellor:
      users.find((u) => u.id === client.counsellorId)?.name ??
      "Your counsellor",
    updatedAt: latest([client.since, ...applications.map((a) => a.updatedAt)]),
    applications,
  };
}
