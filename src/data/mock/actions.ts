/** The demonstration's version of each action, changing the sample records. */

import {
  defaultAccess,
  lockedAccess,
  moduleKeys,
  roleIds,
  setRoleAccessChanges,
} from "@/config/roles";
import { versionUrl } from "@/features/clients/files";
import type { Resource } from "../adapter";
import type { CrmActions, RoleAccessView } from "../adapter/actions";
import { getPreferences, setPreferences } from "../preferences";
import type { CrmDocument, CrmRecords, ResourceName } from "../types";

type Resources = { [K in ResourceName]: Resource<CrmRecords[K]> };

const now = () => new Date().toISOString();
const stamp = () => Date.now().toString().slice(-6);
const sizeKb = (file: File) => Math.max(1, Math.round(file.size / 1024));
const demoKey = { key: "demo_FAKE_KEY_not_a_real_secret_0000" };

const typeOf = (name: string): CrmDocument["type"] =>
  /\.pdf$/i.test(name) ? "pdf" : /\.docx$/i.test(name) ? "docx" : "image";

/** The demonstration keeps role access changes in this browser only. */
function demoRoleAccess(): RoleAccessView {
  return {
    roles: roleIds,
    modules: moduleKeys,
    defaults: Object.fromEntries(
      moduleKeys.map((m) => [
        m,
        Object.fromEntries(roleIds.map((r) => [r, defaultAccess(r, m)])),
      ]),
    ),
    locked: Object.fromEntries(
      moduleKeys.map((m) => [m, lockedAccess[m] ?? []]),
    ),
    changes: getPreferences().roleAccess ?? {},
  };
}

export function mockActions(data: Resources): CrmActions {
  const logged = async (
    doc: CrmDocument,
    action: string,
    patch: Partial<CrmDocument> = {},
  ) => {
    const latest = await data.documents.get(doc.id);
    await data.documents.update(doc.id, {
      ...patch,
      log: [{ at: now(), by: "You", action }, ...latest.log],
    });
  };

  const openCase: CrmActions["openCase"] = async (client, input) => {
    const type = (await data.visaTypes.list()).items.find(
      (t) => t.id === input.category,
    );
    return data.cases.create({
      id: `SC-${stamp()}`,
      clientId: client.id,
      leadId: client.leadId,
      category: input.category,
      serviceType: input.serviceType,
      country: input.country,
      programme: input.programme,
      stage: type?.stages[0] ?? "Assessment",
      ownerId: input.ownerId,
      priority: input.priority,
      status: "Active",
      createdAt: now(),
      deadlines: input.deadline
        ? [
            {
              id: "d1",
              label: "Submit application",
              date: input.deadline,
              done: false,
            },
          ]
        : [],
      history: [{ at: now(), text: "Case opened", actor: "You" }],
    });
  };

  const newClient = async (
    leadId: string,
    input: Parameters<CrmActions["addClient"]>[0],
    converted: boolean,
  ) => {
    const id = `CL-${stamp()}`;
    const { fullName, phone, email, counsellorId, priority } = input;
    await data.clients.create({
      id,
      leadId,
      fullName,
      phone,
      email,
      counsellorId,
      teamIds: [],
      priority,
      status: "Active",
      since: now(),
      convertedFromLead: converted,
    });
    const made = await openCase(
      { id, leadId },
      { ...input.case, ownerId: counsellorId, priority },
    );
    return { id, caseId: made.id };
  };

  return {
    openCase,
    async convertLead(leadId, input) {
      const client = await newClient(leadId, input, true);
      await data.leads.update(leadId, {
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        clientId: client.id,
        stageId: "won",
        ownerId: input.counsellorId,
        lastActivityAt: now(),
      });
      for (const d of (await data.documents.list()).items)
        if (d.leadId === leadId)
          await data.documents.update(d.id, {
            clientId: client.id,
            caseId: client.caseId,
          });
      return { clientId: client.id };
    },
    async addClient(input) {
      const n = stamp();
      const leadId = `LD-${n}`;
      const { fullName, phone, email } = input;
      const client = await newClient(leadId, input, false);
      await data.leads.create({
        id: leadId,
        contactId: `CT-${n}`,
        clientId: client.id,
        fullName,
        phone,
        email,
        type: "general",
        stageId: "won",
        ownerId: input.counsellorId,
        destination: input.case.country,
        source: "manual",
        consent: { status: "Not recorded" },
        createdAt: now(),
        lastActivityAt: now(),
      });
      return { clientId: client.id };
    },

    async uploadDocument(input, file) {
      const at = now();
      await data.documents.create({
        ...input,
        type: typeOf(file.name),
        sizeKb: sizeKb(file),
        status: "Submitted",
        uploadedAt: at,
        uploadedBy: "You",
        uploadedVia: "Staff upload",
        versions: [
          {
            n: 1,
            fileName: file.name,
            sizeKb: sizeKb(file),
            at,
            by: "You",
            url: URL.createObjectURL(file),
          },
        ],
        comments: [],
        log: [{ at, by: "You", action: "Uploaded version 1" }],
      });
    },
    async replaceDocument(doc, file) {
      const at = now();
      const n = Math.max(...doc.versions.map((v) => v.n)) + 1;
      await logged(doc, `Replaced with version ${n}`, {
        versions: [
          ...doc.versions,
          {
            n,
            fileName: file.name,
            sizeKb: sizeKb(file),
            at,
            by: "You",
            url: URL.createObjectURL(file),
          },
        ],
        type: typeOf(file.name),
        sizeKb: sizeKb(file),
        status: "Submitted",
        uploadedAt: at,
        uploadedBy: "You",
      });
    },
    reviewDocument: (doc, status, reason) =>
      logged(doc, `Status set to ${status}`, {
        status,
        comments: reason
          ? [
              { at: now(), by: "You", text: `${status}: ${reason}` },
              ...doc.comments,
            ]
          : doc.comments,
      }),
    commentDocument: (doc, text) =>
      logged(doc, "Added a note", {
        comments: [{ at: now(), by: "You", text }, ...doc.comments],
      }),
    recordDocumentAccess: (doc, action) => logged(doc, action),
    documentUrl: async (doc, version) => versionUrl(doc, version),

    async refundPayment(payment, amount, reason) {
      await data.payments.create({
        invoiceId: payment.invoiceId,
        at: now(),
        method: payment.method,
        reference: `${payment.reference}-RF`,
        amount: { amount, currency: payment.amount.currency },
        fee: 0,
        kind: "Refund",
        status: "Pending",
        reconciled: false,
        reason,
      });
    },
    async reversePayment(payment, reason) {
      await data.payments.create({
        invoiceId: payment.invoiceId,
        at: now(),
        method: payment.method,
        reference: `${payment.reference}-RV`,
        amount: payment.amount,
        fee: 0,
        kind: "Reversal",
        status: "Pending",
        reconciled: false,
        reason,
      });
      await data.payments.update(payment.id, { status: "Reversed" });
    },

    async inviteStaff({ reason: _, ...input }) {
      await data.users.create({ ...input, mfa: false, status: "Invited" });
      return {};
    },
    async changeAccess(user, patch, reason) {
      const before = JSON.stringify({
        role: user.role,
        scope: user.scope,
        status: user.status,
      });
      await data.users.update(user.id, patch);
      await data.audit.create({
        at: now(),
        actor: "You",
        action: "Access changed",
        object: user.name,
        before,
        after: JSON.stringify(patch),
        reason,
        source: "user",
        sensitive: true,
      });
    },
    resetAccess: async () => ({}),

    async createApiClient(name, scopes) {
      await data.apiClients.create({
        name,
        scopes,
        createdAt: now(),
        masked: "demo_••••••••0000",
        status: "Active",
      });
      return demoKey;
    },
    async roleAccess() {
      return demoRoleAccess();
    },
    async saveRoleAccess(changes) {
      setPreferences({ roleAccess: changes });
      setRoleAccessChanges(changes);
      return demoRoleAccess();
    },
    async systemStatus() {
      return null;
    },
    async rotateApiClient(client) {
      await data.apiClients.update(client.id, { masked: "demo_••••••••9C1D" });
      return demoKey;
    },
  };
}
