/** The demonstration's version of each action, changing the sample records. */

import {
  defaultAccess,
  lockedAccess,
  moduleKeys,
  roleIds,
  setRoleAccessChanges,
} from "@/config/roles";
import { versionUrl } from "@/features/clients/files";
import { buildPortalView } from "@/features/portal/build";
import type { Resource } from "../adapter";
import type { CrmActions, RoleAccessView } from "../adapter/actions";
import { getPreferences, setPreferences } from "../preferences";
import type {
  CrmDocument,
  CrmRecords,
  AiSettings,
  ChannelAccount,
  ChannelsView,
  PortalAccount,
  ResourceName,
} from "../types";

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

/**
 * Demonstration numbers and pages. No key is kept: only its last characters,
 * as the real server shows them.
 */
let demoChannels: ChannelAccount[] | undefined;
const demoMeta: ChannelsView["meta"] = {
  appSecret: "missing",
  verifyToken: "missing",
  webhookPath: "/api/v1/webhooks/meta",
};

async function channelList(data: Resources) {
  if (!demoChannels) {
    const staff = (await data.users.list()).items.filter(
      (u) => u.role === "counsellor" && u.status === "Active",
    );
    const at = new Date(Date.now() - 20 * 86_400_000).toISOString();
    const sample = (
      id: string,
      channel: ChannelAccount["channel"],
      name: string,
      display: string,
      memberIds: string[],
    ): ChannelAccount => ({
      id,
      channel,
      name,
      externalId: {
        "ch-1": "100000000000001",
        "ch-2": "100000000000002",
        "ch-3": "200000000000001",
        "ch-4": "300000000000001",
      }[id] as string,
      display,
      tokenHint: "••••DEMO",
      status: "Active",
      memberIds,
      checkedAt: at,
      createdAt: at,
      createdBy: "Farhana Rahman",
    });
    demoChannels = [
      sample(
        "ch-1",
        "whatsapp",
        "Main office WhatsApp",
        "+880 1X00-000001",
        staff.slice(0, 2).map((u) => u.id),
      ),
      sample(
        "ch-2",
        "whatsapp",
        "Student desk WhatsApp",
        "+880 1X00-000002",
        staff.slice(1, 3).map((u) => u.id),
      ),
      sample(
        "ch-3",
        "messenger",
        "ICE Global Facebook page",
        "ICE Global",
        staff.slice(0, 1).map((u) => u.id),
      ),
      sample(
        "ch-4",
        "instagram",
        "ICE Global Instagram",
        "@iceglobal (sample)",
        staff.slice(0, 1).map((u) => u.id),
      ),
    ];
  }
  return demoChannels;
}

/** Demonstration AI settings, kept until the page is reloaded. Nothing is sent anywhere. */
let demoAi: AiSettings = {
  enabled: false,
  provider: "anthropic",
  model: "claude-haiku-5-5",
  hasKey: false,
  mode: "after_hours",
  office: { days: [0, 1, 2, 3, 4, 6], start: "10:00", end: "18:00", timeZone: "Asia/Dhaka" },
  resumeAfterHours: 12,
  maxPerConversationPerDay: 6,
  maxPerDay: 200,
  delaySeconds: 8,
  instructions: "",
  closedMessage:
    "Thank you for contacting ICE Global. Our office is closed right now. A counsellor will reply when we open at {opens}.",
  firstReplyNote:
    "This is an automated assistant. A counsellor will follow up when the office opens.",
  state: { failures: 0 },
  stats: { today: 0, week: 0 },
};

/** Demonstration portal accounts, kept until the page is reloaded. */
const portalAccounts = new Map<string, PortalAccount>();

/** What a client would see, built from the sample records. */
export async function demoPortalView(data: Resources, clientId: string) {
  const client = await data.clients.get(clientId);
  const [cases, types, users] = await Promise.all([
    data.cases.list(),
    data.visaTypes.list(),
    data.users.list(),
  ]);
  return buildPortalView(client, cases.items, types.items, users.items);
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
    documentCategories: async () => [
      ...new Set((await data.documents.list()).items.map((d) => d.category)),
    ],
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
    async setPhoto(userId, photo) {
      await data.users.update(userId, { photo: photo ?? undefined });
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
    async portalStatus(clientId) {
      return {
        account: portalAccounts.get(clientId) ?? null,
        view: await demoPortalView(data, clientId),
      };
    },
    async portalLink(clientId, email) {
      const address = email.trim().toLowerCase();
      for (const [id, account] of portalAccounts)
        if (id !== clientId && account.email === address)
          throw new Error("Another client already signs in with this email.");
      const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
      const existing = portalAccounts.get(clientId);
      portalAccounts.set(clientId, {
        email: address,
        status: existing?.status === "Active" ? "Active" : "Invited",
        createdAt: existing?.createdAt ?? now(),
        createdBy: existing?.createdBy ?? "You",
        lastLogin: existing?.lastLogin,
        linkExpiresAt: expiresAt,
      });
      return {
        link: `${window.location.origin}/portal/set-password#demo-${clientId}`,
        expiresAt,
      };
    },
    async portalDisable(clientId) {
      const account = portalAccounts.get(clientId);
      if (account)
        portalAccounts.set(clientId, {
          ...account,
          status: "Disabled",
          linkExpiresAt: undefined,
        });
    },
    async channels() {
      return {
        meta: { ...demoMeta },
        accounts: structuredClone(await channelList(data)),
      };
    },
    async addChannel(input) {
      const list = await channelList(data);
      if (
        list.some(
          (a) =>
            a.channel === input.channel && a.externalId === input.externalId,
        )
      )
        throw new Error("This one is already added.");
      const made: ChannelAccount = {
        id: `ch-${stamp()}`,
        channel: input.channel,
        name: input.name.trim(),
        externalId: input.externalId,
        display: "Checked with Meta in the real system",
        tokenHint: `••••${input.token.trim().slice(-4)}`,
        status: "Active",
        memberIds: [...new Set(input.memberIds)],
        checkedAt: now(),
        createdAt: now(),
        createdBy: "You",
      };
      list.push(made);
      return structuredClone(made);
    },
    async updateChannel(id, patch) {
      const list = await channelList(data);
      const account = list.find((a) => a.id === id);
      if (!account) throw new Error("No such number or page.");
      if (patch.name) account.name = patch.name.trim();
      if (patch.token)
        account.tokenHint = `••••${patch.token.trim().slice(-4)}`;
      if (patch.status) account.status = patch.status;
      if (patch.memberIds) account.memberIds = [...new Set(patch.memberIds)];
      return structuredClone(account);
    },
    async checkChannel(id) {
      const account = (await channelList(data)).find((a) => a.id === id);
      if (!account) throw new Error("No such number or page.");
      account.checkedAt = now();
      return structuredClone(account);
    },
    async saveMetaApp(input) {
      if (input.appSecret) demoMeta.appSecret = "saved";
      if (input.verifyToken) demoMeta.verifyToken = "saved";
      return { ...demoMeta };
    },
    async aiSettings() {
      return structuredClone(demoAi);
    },
    async saveAiSettings({ apiKey, office, ...patch }) {
      demoAi = {
        ...demoAi,
        ...patch,
        office: { ...demoAi.office, ...office },
        ...(apiKey
          ? { hasKey: true, keyHint: `••••${apiKey.slice(-4)}`, state: { failures: 0 } }
          : {}),
      };
      return structuredClone(demoAi);
    },
    async checkAi() {
      demoAi = { ...demoAi, state: { failures: 0, lastOkAt: now() } };
      return { ok: true as const };
    },
    async aiStatus() {
      return { enabled: demoAi.enabled, state: demoAi.enabled ? ("working" as const) : ("off" as const) };
    },
    async myChannels() {
      return (await channelList(data)).map(
        ({ id, channel, name, display, status }) => ({
          id,
          channel,
          name,
          display,
          status,
        }),
      );
    },
    async rotateApiClient(client) {
      await data.apiClients.update(client.id, { masked: "demo_••••••••9C1D" });
      return demoKey;
    },
  };
}
