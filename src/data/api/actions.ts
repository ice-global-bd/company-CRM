import type { CrmDataAdapter } from "../adapter";
import type {
  CaseInput,
  CrmActions,
  RoleAccessView,
  SystemStatus,
} from "../adapter/actions";
import type { ApiClient, ServiceCase } from "../types";
import { api, request } from "./session";

type Resources = Omit<CrmDataAdapter, "finance" | "actions">;

const post = <T = void>(path: string, body: unknown = {}) =>
  api<T>(path, { method: "POST", body });

const deadlines = (input: CaseInput) =>
  input.deadline
    ? [
        {
          id: "d1",
          label: "Submit application",
          date: input.deadline,
          done: false,
        },
      ]
    : undefined;

const caseBody = (input: CaseInput) => ({
  category: input.category,
  country: input.country,
  serviceType: input.serviceType,
  programme: input.programme,
});

/** The one-time link a colleague uses to choose their password. */
const passwordLink = (token: string) => ({
  link: `${window.location.origin}/set-password#${token}`,
});

function fileForm(file: File, fields: object = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields))
    if (value && key !== "clientId") form.set(key, String(value));
  form.set("file", file);
  return form;
}

/** Concurrent requests for the same file share one download, and one log entry. */
const loading = new Map<string, Promise<string>>();

export function apiActions(data: Resources): CrmActions {
  const openCase: CrmActions["openCase"] = (client, input) =>
    post<ServiceCase>("/cases", {
      ...caseBody(input),
      clientId: client.id,
      ownerId: input.ownerId,
      priority: input.priority,
      deadlines: deadlines(input),
    });

  const createApiClient = (name: string, scopes: string[]) =>
    post<{ client: ApiClient; key: string }>("/api-clients", { name, scopes });

  return {
    openCase,
    async convertLead(leadId, input) {
      const { fullName, phone, email, counsellorId, priority } = input;
      // Corrections made while converting are saved to the person first.
      await data.leads.update(leadId, { fullName, phone, email });
      const result = await post<{
        client: { id: string };
        case?: ServiceCase;
      }>(`/leads/${leadId}/convert`, {
        counsellorId,
        priority,
        case: caseBody(input.case),
      });
      const dates = deadlines(input.case);
      if (dates && result.case)
        await data.cases.update(result.case.id, { deadlines: dates });
      return { clientId: result.client.id };
    },
    async addClient(input) {
      const { case: first, ...person } = input;
      const client = await post<{ id: string; leadId: string }>("/clients", {
        ...person,
        phone: person.phone || undefined,
        email: person.email || undefined,
      });
      await openCase(client, {
        ...first,
        ownerId: person.counsellorId,
        priority: person.priority,
      });
      return { clientId: client.id };
    },

    uploadDocument: (input, file) => post("/documents", fileForm(file, input)),
    replaceDocument: (doc, file) =>
      post(`/documents/${doc.id}/versions`, fileForm(file)),
    reviewDocument: (doc, status, reason) =>
      post(`/documents/${doc.id}/review`, { status, comment: reason }),
    commentDocument: (doc, text) =>
      post(`/documents/${doc.id}/comments`, { text }),
    // The server records access itself when the file is fetched.
    recordDocumentAccess: async () => {},
    documentCategories: () =>
      api<{ categories: string[] }>("/documents/categories").then(
        (r) => r.categories,
      ),
    documentUrl(doc, version, use) {
      const disposition = use === "preview" ? "inline" : "attachment";
      const path = `/documents/${doc.id}/versions/${version.n}/file?disposition=${disposition}`;
      let pending = loading.get(path);
      if (!pending) {
        pending = request(path)
          .then(async (r) => URL.createObjectURL(await r.blob()))
          .finally(() => loading.delete(path));
        loading.set(path, pending);
      }
      return pending;
    },

    refundPayment: (payment, amount, reason) =>
      post(`/payments/${payment.id}/refund`, {
        amount,
        reason,
        method: payment.method,
        reference: `${payment.reference}-RF`,
      }),
    reversePayment: (payment, reason) =>
      post(`/payments/${payment.id}/reverse`, { reason }),

    async inviteStaff({ reason: _, ...input }) {
      const result = await post<{ inviteToken: string }>("/users", input);
      return passwordLink(result.inviteToken);
    },
    changeAccess: (user, patch, reason) =>
      api(`/users/${user.id}`, {
        method: "PATCH",
        body: { ...patch, reason },
      }),
    setPhoto: (_, photo) => post("/auth/photo", { photo }),
    async resetAccess(user, reason) {
      const result = await post<{ inviteToken: string }>(
        `/users/${user.id}/reset-access`,
        { reason },
      );
      return passwordLink(result.inviteToken);
    },

    createApiClient,
    roleAccess: () => api<RoleAccessView>("/config/role-access"),
    saveRoleAccess: (changes, reason) =>
      api<RoleAccessView>("/config/role-access", {
        method: "PUT",
        body: { access: changes, reason },
      }),
    systemStatus: () => api<SystemStatus>("/config/status"),
    portalStatus: (clientId) => api(`/clients/${clientId}/portal`),
    async portalLink(clientId, email) {
      const reply = await post<{ token: string; expiresAt: string }>(
        `/clients/${clientId}/portal/link`,
        { email },
      );
      return {
        link: `${window.location.origin}/portal/set-password#${reply.token}`,
        expiresAt: reply.expiresAt,
      };
    },
    portalDisable: (clientId) => post(`/clients/${clientId}/portal/disable`),
    channels: () => api("/channels"),
    addChannel: (input) => post("/channels", input),
    updateChannel: (id, patch) =>
      api(`/channels/${id}`, { method: "PATCH", body: patch }),
    checkChannel: (id) => post(`/channels/${id}/check`),
    saveMetaApp: (input) =>
      api("/channels/meta-app", { method: "PUT", body: input }),
    myChannels: () => api("/channels/mine"),
    aiSettings: () => api("/ai/settings"),
    saveAiSettings: (patch) =>
      api("/ai/settings", { method: "PUT", body: patch }),
    checkAi: () => post("/ai/check"),
    aiStatus: () => api("/ai/status"),
    async rotateApiClient(client) {
      const next = await createApiClient(client.name, client.scopes);
      await post(`/api-clients/${client.id}/revoke`);
      return next;
    },
  };
}
