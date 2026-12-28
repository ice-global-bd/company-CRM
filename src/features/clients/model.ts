"use client";
import { visaTags } from "@/config/visa";
import { useList } from "@/data";
import { useCurrentUserId, usePreferences } from "@/data/preferences";
import type {
  Appointment,
  Client,
  CrmDocument,
  ServiceCase,
  Task,
  VisaRequirement,
  VisaType,
} from "@/data/types";
import { dayKey } from "@/lib/format";

export const SOON_DAYS = 60;
export const DEADLINE_DAYS = 14;

export const daysUntil = (iso: string) =>
  Math.round(
    (new Date(`${dayKey(iso)}T00:00:00Z`).getTime() -
      new Date(`${dayKey(new Date())}T00:00:00Z`).getTime()) /
      86400000,
  );

export type RequirementState =
  | "Missing"
  | "Not provided"
  | "Submitted"
  | "Under review"
  | "Needs correction"
  | "Rejected"
  | "Approved"
  | "Expired";

export interface RequirementRow {
  requirement: VisaRequirement;
  document?: CrmDocument;
  state: RequirementState;
  expiringSoon: boolean;
}

export function documentState(doc: CrmDocument) {
  const left = doc.expiresAt ? daysUntil(doc.expiresAt) : undefined;
  return {
    state: (left !== undefined && left < 0
      ? "Expired"
      : doc.status) as RequirementState,
    expiringSoon: left !== undefined && left >= 0 && left <= SOON_DAYS,
  };
}

/** The checklist of one case: each requirement of its own visa category, and what has arrived. */
export function checklist(
  item: ServiceCase,
  types: VisaType[],
  documents: CrmDocument[],
): RequirementRow[] {
  const type = types.find((t) => t.id === item.category);
  return (type?.requirements ?? []).map((requirement) => {
    const document = documents
      .filter((d) => d.caseId === item.id && d.requirementId === requirement.id)
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0];
    if (!document)
      return {
        requirement,
        state: requirement.required ? "Missing" : "Not provided",
        expiringSoon: false,
      };
    return { requirement, document, ...documentState(document) };
  });
}

export interface DocumentSummary {
  required: number;
  approved: number;
  waiting: number;
  correction: number;
  missing: number;
  expiring: number;
}

export function summarise(rows: RequirementRow[]): DocumentSummary {
  const required = rows.filter((r) => r.requirement.required);
  const is = (...states: RequirementState[]) =>
    required.filter((r) => states.includes(r.state)).length;
  return {
    required: required.length,
    approved: is("Approved"),
    waiting: is("Submitted", "Under review"),
    correction: is("Needs correction", "Rejected", "Expired"),
    missing: is("Missing"),
    expiring: rows.filter((r) => r.expiringSoon).length,
  };
}

export function stagesOf(item: ServiceCase, types: VisaType[]) {
  return types.find((t) => t.id === item.category)?.stages ?? [];
}

export interface ClientView {
  client: Client;
  cases: ServiceCase[];
  open: ServiceCase[];
  documents: DocumentSummary;
  tasks: Task[];
  overdue: number;
  nextTask?: Task;
  nextDate?: { label: string; date: string; caseId?: string };
  appointment?: Appointment;
  alerts: { text: string; urgent: boolean }[];
}

export function buildView(
  client: Client,
  data: {
    cases: ServiceCase[];
    documents: CrmDocument[];
    types: VisaType[];
    tasks: Task[];
    appointments: Appointment[];
  },
): ClientView {
  const cases = data.cases.filter((c) => c.clientId === client.id);
  const open = cases.filter(
    (c) => c.status === "Active" || c.status === "On hold",
  );
  const rows = open.flatMap((c) =>
    checklist(c, data.types, data.documents).map((r) => ({
      ...r,
      // Says which application, when a client has more than one.
      where:
        open.length > 1 ? ` (${visaTags[c.category].toLowerCase()} case)` : "",
    })),
  );
  const documents = summarise(rows);
  const tasks = data.tasks
    .filter((t) => t.leadId === client.leadId && t.state !== "Done")
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const today = dayKey(new Date());
  const overdueTasks = tasks.filter((t) => dayKey(t.dueAt) < today);
  const deadlines = open
    .flatMap((c) =>
      c.deadlines.filter((d) => !d.done).map((d) => ({ ...d, caseId: c.id })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const appointment = data.appointments
    .filter(
      (a) =>
        a.leadId === client.leadId &&
        dayKey(a.start) >= today &&
        !["Cancelled", "Attended", "No-show"].includes(a.status),
    )
    .sort((a, b) => a.start.localeCompare(b.start))[0];

  const alerts: ClientView["alerts"] = [];
  const add = (text: string, urgent = false) => alerts.push({ text, urgent });
  for (const d of deadlines) {
    const left = daysUntil(d.date);
    if (left < 0) add(
        `Deadline passed: ${d.label} (${-left} ${left === -1 ? "day" : "days"} ago)`,
        true,
      );
    else if (left <= DEADLINE_DAYS)
      add(`${d.label} due ${left === 0 ? "today" : `in ${left} days`}`);
  }
  if (overdueTasks.length)
    add(
      `${overdueTasks.length} overdue ${overdueTasks.length === 1 ? "task" : "tasks"}`,
      true,
    );
  for (const r of rows) {
    if (r.state === "Expired")
      add(`${r.requirement.label}${r.where} has expired`, true);
    else if (r.expiringSoon && r.document?.expiresAt)
      add(
        `${r.requirement.label}${r.where} expires in ${daysUntil(r.document.expiresAt)} days`,
      );
  }
  if (client.passportExpiry && daysUntil(client.passportExpiry) <= SOON_DAYS)
    add(`Passport expires in ${daysUntil(client.passportExpiry)} days`);
  if (documents.correction)
    add(
      `${documents.correction} ${documents.correction === 1 ? "document needs" : "documents need"} correction`,
    );
  if (documents.missing)
    add(
      `${documents.missing} required ${documents.missing === 1 ? "document" : "documents"} missing`,
    );

  return {
    client,
    cases,
    open,
    documents,
    tasks,
    overdue: overdueTasks.length,
    nextTask: tasks[0],
    nextDate: deadlines[0],
    appointment,
    alerts:
      client.status === "Completed" || client.status === "Closed" ? [] : alerts,
  };
}

/** All client data, limited for counsellors to clients they lead or support (display only). */
export function useClientViews() {
  const clients = useList("clients");
  const cases = useList("cases");
  const documents = useList("documents");
  const types = useList("visaTypes");
  const tasks = useList("tasks");
  const appointments = useList("appointments");
  const { role } = usePreferences();
  const me = useCurrentUserId();
  const queries = [
    clients,
    cases,
    documents,
    types,
    tasks,
    appointments,
  ] as const;
  const ready = queries.every((q) => q.data);
  const views = ready
    ? (clients.data ?? [])
        .filter(
          (c) =>
            role !== "counsellor" ||
            c.counsellorId === me ||
            c.teamIds.includes(me),
        )
        .map((c) =>
          buildView(c, {
            cases: cases.data ?? [],
            documents: documents.data ?? [],
            types: types.data ?? [],
            tasks: tasks.data ?? [],
            appointments: appointments.data ?? [],
          }),
        )
    : undefined;
  return {
    data: views,
    types: types.data ?? [],
    isPending: !ready,
    isError: queries.some((q) => q.isError),
    error: queries.find((q) => q.isError)?.error ?? null,
    refetch: () => queries.forEach((q) => void q.refetch()),
  };
}
