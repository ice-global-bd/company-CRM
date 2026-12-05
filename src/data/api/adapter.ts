/**
 * The adapter that talks to the backend. The server decides identities, times,
 * history and permissions, so only the properties a person may set are sent.
 */
import type {
  CrmDataAdapter,
  FinanceSummary,
  Page,
  Resource,
} from "../adapter";
import type {
  Assessment,
  CrmRecords,
  Expense,
  Handoff,
  Invoice,
  Payment,
  ResourceName,
  StudyProfile,
  WorkProfile,
} from "../types";
import { apiActions } from "./actions";
import { ApiError, api, getSession } from "./session";

const paths: Record<ResourceName, string> = {
  contacts: "contacts",
  leads: "leads",
  studyProfiles: "study-profiles",
  workProfiles: "work-profiles",
  clients: "clients",
  visaTypes: "visa-types",
  activities: "activities",
  notes: "notes",
  tasks: "tasks",
  appointments: "appointments",
  cases: "cases",
  documents: "documents",
  sources: "sources",
  assessments: "assessments",
  conversations: "conversations",
  messages: "messages",
  handoffs: "handoffs",
  invoices: "invoices",
  payments: "payments",
  expenses: "expenses",
  statementLines: "statement-lines",
  users: "users",
  audit: "audit",
  notifications: "notifications",
  knowledge: "knowledge",
  connections: "connections",
  apiClients: "api-clients",
  events: "events",
  failures: "failures",
  answers: "answers",
};

const words = (list: string) => list.split(" ");

const contact = "fullName phone email language channelIdentities";
const lead =
  "fullName phone email type stageId ownerId destination level intake service source campaign consent lostReason preferredHours optOut";
const study =
  "subject university qualification institution passingYear grade languageTest budget sponsor bankStatementAvailable";
const work = "occupation education experience skills preferredIndustry";
const client =
  "fullName phone email dateOfBirth nationality passportNumber passportExpiry address emergencyContact counsellorId teamIds priority status";
const serviceCase =
  "serviceType country university programme stage ownerId priority status fee scope deadlines";
const task =
  "title kind leadId dueAt ownerId priority method state contacted outcome notes reminder repeat escalation";
const booking = "purpose counsellorId start minutes channel notes";
const source = "title url type country checkedOn reviewer status";
const assessment =
  "programme admission visa financial requirements missing alternatives sourceIds";
const handoff =
  "leadId person channel reason type destination priority summary nextStep";
const invoice = "leadId caseId dueAt total description";
const knowledge =
  "section title country status workflow lastVerified reviewer sourceUrl details";

/** Properties accepted when creating and when changing each resource. */
const writable: Partial<
  Record<ResourceName, { create?: string; update?: string }>
> = {
  contacts: { create: contact, update: contact },
  leads: { create: lead, update: lead },
  studyProfiles: { create: `id ${study}`, update: study },
  workProfiles: { create: `id ${work}`, update: work },
  clients: { create: client, update: client },
  visaTypes: { update: "stages requirements" },
  activities: { create: "leadId caseId kind text at" },
  notes: { create: "leadId caseId text" },
  tasks: { create: task, update: task },
  appointments: {
    create: `leadId ${booking}`,
    update: `${booking} status recap cancelReason`,
  },
  cases: { create: `clientId category ${serviceCase}`, update: serviceCase },
  documents: {
    update: "name category description caseId requirementId expiresAt",
  },
  sources: { create: source, update: source },
  assessments: { create: `leadId ${assessment}`, update: assessment },
  conversations: {
    create: "leadId name channel",
    update: "leadId aiState unread needsReply summary",
  },
  messages: { create: "conversationId author text" },
  handoffs: {
    create: `conversationId ${handoff}`,
    update: `${handoff} status assigneeId`,
  },
  invoices: { create: invoice, update: invoice },
  payments: { create: "invoiceId method reference amount fee at status" },
  expenses: {
    create: "at category vendor purpose amount evidence",
    update: "at category vendor purpose amount evidence",
  },
  statementLines: { create: "at line amount" },
  knowledge: { create: knowledge, update: knowledge },
  notifications: { update: "read" },
  answers: { update: "rating comment" },
  failures: { update: "state" },
};

type Values = Record<string, unknown>;

/** On a change, a property given as empty is cleared; on creation it is left out. */
function clean(input: Values, allowed: string, clearing: boolean) {
  const keys = new Set(words(allowed));
  return Object.fromEntries(
    Object.entries(input)
      .filter(([key]) => keys.has(key))
      .map(([key, value]) => [key, value === "" ? undefined : value])
      .filter(([, value]) => clearing || value !== undefined)
      .map(([key, value]) => [key, value === undefined ? null : value]),
  );
}

const unknownField = { value: null, origin: "self_reported", updatedAt: "" };

/** Fills what the server leaves out, so screens can rely on the shape. */
function shape<T>(name: ResourceName, row: T): T {
  const values = row as Values;
  if (name === "studyProfiles" || name === "workProfiles") {
    const keys = words(name === "studyProfiles" ? study : work);
    return {
      ...Object.fromEntries(keys.map((k) => [k, unknownField])),
      ...values,
    } as T;
  }
  if (name === "invoices")
    return { ...values, number: values.number || "Draft" } as T;
  if (name === "users") {
    const me = getSession()?.user;
    const mine = me?.id === values.id ? me : undefined;
    return {
      email: "",
      scope: "Own",
      mfa: false,
      ...mine,
      ...values,
    } as T;
  }
  return row;
}

const post = <T>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", body });

/** Changes that are really an action on the server. */
async function special(
  name: ResourceName,
  id: string,
  patch: Values,
): Promise<boolean> {
  if (name === "invoices") {
    const { status, voidReason } = patch as Partial<Invoice>;
    if (status === "Issued") await post(`/invoices/${id}/issue`);
    else if (status === "Voided")
      await post(`/invoices/${id}/void`, { reason: voidReason });
    else return false;
    return true;
  }
  if (name === "payments") {
    const { status } = patch as Partial<Payment>;
    if (status === "Completed") await post(`/payments/${id}/confirm`);
    else if (status === "Failed") await post(`/payments/${id}/fail`);
    else return false;
    return true;
  }
  if (name === "expenses") {
    const { status, reason } = patch as Partial<Expense>;
    if (status === "Approved") await post(`/expenses/${id}/approve`, {});
    else if (status === "Rejected")
      await post(`/expenses/${id}/reject`, { reason });
    else return false;
    return true;
  }
  if (name === "handoffs") {
    const { status, assigneeId } = patch as Partial<Handoff>;
    if (status !== "Claimed" || assigneeId !== getSession()?.user.id)
      return false;
    await post(`/handoffs/${id}/claim`);
    return true;
  }
  if (name === "assessments") {
    const { counsellorOutcome } = patch as Partial<Assessment>;
    if (!counsellorOutcome) return false;
    await post(`/assessments/${id}/outcome`, { note: counsellorOutcome.note });
    return true;
  }
  if (name === "apiClients" && patch.status === "Revoked") {
    await post(`/api-clients/${id}/revoke`);
    return true;
  }
  return false;
}

const unavailable = () =>
  new Error("This cannot be changed through the server yet.");

async function everyPage<T>(path: string) {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await api<Page<T>>(`/${path}?pageSize=500&page=${page}`);
    items.push(...result.items);
    if (items.length >= result.total || !result.items.length) return items;
  }
}

function resource<K extends ResourceName>(name: K): Resource<CrmRecords[K]> {
  type T = CrmRecords[K];
  const path = paths[name];
  const get = async (id: string) =>
    shape(name, await api<T>(`/${path}/${encodeURIComponent(id)}`));
  return {
    get,
    async list(query) {
      try {
        let result: Page<T>;
        if (name === "connections") result = await api<Page<T>>(`/${path}`);
        else if (query) {
          const params = new URLSearchParams(query.filters);
          if (query.search) params.set("search", query.search);
          if (query.page) params.set("page", String(query.page));
          if (query.pageSize) params.set("pageSize", String(query.pageSize));
          if (query.sort) {
            params.set("sort", query.sort.field);
            params.set("direction", query.sort.direction);
          }
          result = await api<Page<T>>(`/${path}?${params}`);
        } else {
          const items = await everyPage<T>(path);
          result = {
            items,
            total: items.length,
            page: 1,
            pageSize: items.length,
          };
        }
        return { ...result, items: result.items.map((r) => shape(name, r)) };
      } catch (error) {
        // A role without this module simply has none of these records.
        if (error instanceof ApiError && error.status === 403)
          return { items: [], total: 0, page: 1, pageSize: 0 };
        throw error;
      }
    },
    async create(input) {
      const allowed = writable[name]?.create;
      if (!allowed) throw unavailable();
      const body = clean(input as Values, allowed, false);
      return shape(name, await post<T>(`/${path}`, body));
    },
    async update(id, patch) {
      const values = patch as Values;
      if (!(await special(name, id, values))) {
        const allowed = writable[name]?.update;
        if (!allowed) throw unavailable();
        const body = clean(values, allowed, true);
        if (Object.keys(body).length)
          return shape(
            name,
            await api<T>(`/${path}/${encodeURIComponent(id)}`, {
              method: "PATCH",
              body,
            }),
          );
      }
      return get(id);
    },
  };
}

const noFigures: FinanceSummary = {
  received: null,
  outstanding: null,
  expenses: null,
  refunds: null,
  net: null,
  forecast: null,
  movement: [],
};

export function createApiAdapter(): CrmDataAdapter {
  const resources = Object.fromEntries(
    (Object.keys(paths) as ResourceName[]).map((n) => [n, resource(n)]),
  ) as unknown as Omit<CrmDataAdapter, "finance" | "actions">;
  return {
    ...resources,
    actions: apiActions(resources),
    finance: {
      async summary(range) {
        try {
          return await api<FinanceSummary>(
            `/finance/summary?range=${encodeURIComponent(range)}`,
          );
        } catch (error) {
          if (error instanceof ApiError && error.status === 403)
            return noFigures;
          throw error;
        }
      },
    },
  };
}

export type { StudyProfile, WorkProfile };
