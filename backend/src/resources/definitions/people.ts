/** Contacts, leads, clients, visa applications and the timeline. */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import { can } from "../../access/policy.js";
import {
  assertLead,
  byLead,
  ownClients,
  ownRecordsOnly,
  visibleLeadIds,
} from "../../access/scope.js";
import {
  activities,
  cases,
  clients,
  contacts,
  leads,
  notes,
  studyProfiles,
  visaTypes,
  workProfiles,
} from "../../database/schema.js";
import {
  activeUser,
  assertAssignee,
  findLead,
  hasFull,
  logActivity,
  requireFull,
  without,
} from "../helpers.js";
import type { Context, ResourceDefinition, Row } from "../types.js";
import * as dto from "./people.dto.js";

/** Keeps the copies of name, phone and email in step with the contact. */
export async function syncContact(
  context: Context,
  contactId: string,
  patch: Row,
) {
  const shared = Object.fromEntries(
    ["fullName", "phone", "email"]
      .filter((k) => patch[k] !== undefined)
      .map((k) => [k, patch[k]]),
  );
  if (!Object.keys(shared).length) return;
  await context.db
    .update(contacts)
    .set(shared)
    .where(eq(contacts.id, contactId));
  await context.db
    .update(leads)
    .set(shared)
    .where(eq(leads.contactId, contactId));
  await context.db
    .update(clients)
    .set(shared)
    .where(
      sql`${clients.leadId} in (select ${leads.id} from ${leads} where ${leads.contactId} = ${contactId})`,
    );
}

const contactResource: ResourceDefinition = {
  path: "contacts",
  table: contacts,
  module: "leads",
  create: dto.ContactDto,
  update: dto.ContactPatch,
  search: ["fullName", "phone", "email"],
  sort: ["fullName", "asc"],
  scope: (user) =>
    ownRecordsOnly(user)
      ? sql`${contacts.id} in (select ${leads.contactId} from ${leads} where ${leads.id} in ${visibleLeadIds(user)})`
      : undefined,
  afterUpdate: (row, _previous, context) => syncContact(context, row.id, row),
};

function checkLost(stageId: string, lostReason: unknown) {
  if (stageId === "lost" && !lostReason)
    throw new BadRequestException(
      "A reason is needed to close a lead as lost.",
    );
}

const leadResource: ResourceDefinition = {
  path: "leads",
  table: leads,
  module: "leads",
  create: dto.LeadDto,
  update: dto.LeadPatch,
  search: ["fullName", "phone", "email", "destination", "campaign"],
  sort: ["createdAt", "desc"],
  scope: byLead(leads.id),
  async beforeCreate(input, context) {
    assertAssignee(context.user, input.ownerId);
    if (input.ownerId) await activeUser(context.db, input.ownerId);
    checkLost(input.stageId ?? "new", input.lostReason);
    if (input.contactId) {
      const [contact] = await context.db
        .select()
        .from(contacts)
        .where(
          and(
            eq(contacts.id, input.contactId),
            contactResource.scope!(context.user),
          ),
        );
      if (!contact)
        throw new BadRequestException("The contact does not exist.");
      // An existing person keeps their recorded name, phone and email.
      const { fullName, phone, email } = contact;
      return { ...input, fullName, phone, email };
    }
    const [contact] = await context.db
      .insert(contacts)
      .values({
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
      })
      .returning();
    return { ...input, contactId: contact!.id };
  },
  afterCreate: (row, context) =>
    logActivity(context, row.id, "created", "Lead created"),
  async beforeUpdate(patch, current, context) {
    const differs = (key: string) =>
      patch[key] !== undefined && patch[key] !== current[key];
    if (current.clientId && (differs("stageId") || differs("ownerId")))
      throw new ConflictException(
        "This lead is now a client. Manage it from the client record.",
      );
    if (patch.ownerId !== undefined && patch.ownerId !== current.ownerId) {
      assertAssignee(context.user, patch.ownerId);
      if (patch.ownerId) await activeUser(context.db, patch.ownerId);
    }
    checkLost(
      patch.stageId ?? current.stageId,
      patch.lostReason !== undefined ? patch.lostReason : current.lostReason,
    );
    return { ...patch, lastActivityAt: context.now };
  },
  async afterUpdate(row, previous, context) {
    await syncContact(
      context,
      row.contactId,
      Object.fromEntries(
        ["fullName", "phone", "email"]
          .filter((k) => row[k] !== previous[k])
          .map((k) => [k, row[k]]),
      ),
    );
    if (row.stageId !== previous.stageId)
      await logActivity(
        context,
        row.id,
        "stage",
        `Stage changed from ${previous.stageId} to ${row.stageId}`,
      );
  },
};

const origins = new Set([
  "self_reported",
  "cv_extracted",
  "ai_summary",
  "staff_verified",
]);

function profileFields(input: Row, now: string) {
  return Object.fromEntries(
    Object.entries(without(input, "id"))
      .filter(([, field]) => field)
      .map(([name, field]) => {
        const { value = null, origin } = field as Row;
        if (!origins.has(origin))
          throw new BadRequestException(`"${name}" needs a known origin.`);
        return [name, { value, origin, updatedAt: now }];
      }),
  );
}

function profileResource(
  path: string,
  table: typeof studyProfiles | typeof workProfiles,
  create: new () => object,
  update: new () => object,
): ResourceDefinition {
  return {
    path,
    table,
    module: "leads",
    create,
    update,
    sort: ["id", "asc"],
    scope: byLead(table.id),
    auditValues: false,
    present: (rows) => rows.map((row) => ({ id: row.id, ...row.fields })),
    async beforeCreate(input, context) {
      await assertLead(context.db, context.user, input.id);
      return { id: input.id, fields: profileFields(input, context.now) };
    },
    beforeUpdate: (patch, current, context) => ({
      fields: { ...current.fields, ...profileFields(patch, context.now) },
    }),
  };
}

/** Personal details a role without client write access does not need. */
const personal = [
  "dateOfBirth",
  "passportNumber",
  "passportExpiry",
  "address",
  "emergencyContact",
];

async function checkTeam(context: Context, ids: unknown) {
  for (const id of (ids as string[] | undefined) ?? [])
    await activeUser(context.db, id);
}

const clientResource: ResourceDefinition = {
  path: "clients",
  table: clients,
  module: "clients",
  create: dto.ClientDto,
  update: dto.ClientPatch,
  search: ["fullName", "phone", "email"],
  sort: ["since", "desc"],
  scope: ownClients,
  sensitive: true,
  withheld: (user) => (can(user.role, "clients", "update") ? [] : personal),
  /** A client who did not arrive as an enquiry still gets a person record. */
  async beforeCreate(input, context) {
    requireFull(context.user, "clients", "add a client directly");
    await activeUser(context.db, input.counsellorId);
    await checkTeam(context, input.teamIds);
    const { fullName, phone, email, counsellorId } = input;
    const [contact] = await context.db
      .insert(contacts)
      .values({ fullName, phone, email })
      .returning();
    const [lead] = await context.db
      .insert(leads)
      .values({
        contactId: contact!.id,
        fullName,
        phone,
        email,
        type: "general",
        stageId: "won",
        ownerId: counsellorId,
        source: "manual",
      })
      .returning();
    return { ...input, leadId: lead!.id, since: context.now };
  },
  async afterCreate(row, context) {
    await context.db
      .update(leads)
      .set({ clientId: row.id })
      .where(eq(leads.id, row.leadId));
    await logActivity(context, row.leadId, "created", "Client added");
  },
  async beforeUpdate(patch, current, context) {
    const reassigns =
      (patch.counsellorId && patch.counsellorId !== current.counsellorId) ||
      patch.teamIds;
    if (reassigns) {
      requireFull(context.user, "clients", "change who looks after a client");
      if (patch.counsellorId) await activeUser(context.db, patch.counsellorId);
      await checkTeam(context, patch.teamIds);
    }
    return patch;
  },
  async afterUpdate(row, previous, context) {
    // The person record follows the counsellor, which decides who may open it.
    if (row.counsellorId !== previous.counsellorId)
      await context.db
        .update(leads)
        .set({ ownerId: row.counsellorId })
        .where(eq(leads.id, row.leadId));
    const [lead] = await context.db
      .select()
      .from(leads)
      .where(eq(leads.id, row.leadId));
    await syncContact(
      context,
      lead!.contactId,
      Object.fromEntries(
        ["fullName", "phone", "email"]
          .filter((k) => row[k] !== previous[k])
          .map((k) => [k, row[k]]),
      ),
    );
  },
};

const visaTypeResource: ResourceDefinition = {
  path: "visa-types",
  table: visaTypes,
  module: "clients",
  writeModule: "settings",
  update: dto.VisaTypePatch,
  sort: ["id", "asc"],
  beforeUpdate(patch) {
    if (patch.stages && !patch.stages.length)
      throw new BadRequestException("At least one stage is needed.");
    return patch;
  },
};

export async function visaType(context: Context, id: string) {
  const [type] = await context.db
    .select()
    .from(visaTypes)
    .where(eq(visaTypes.id, id));
  if (!type) throw new BadRequestException("Unknown visa category.");
  return type;
}

function checkFee(context: Context, patch: Row) {
  if (patch.fee !== undefined && !hasFull(context.user, "applications"))
    throw new ForbiddenException("Your role cannot set fees.");
}

export async function prepareCase(input: Row, context: Context) {
  const [client] = await context.db
    .select()
    .from(clients)
    .where(eq(clients.id, input.clientId));
  if (!client) throw new BadRequestException("The client does not exist.");
  await assertLead(context.db, context.user, client.leadId);
  const type = await visaType(context, input.category);
  const stage = input.stage ?? type.stages[0];
  if (!type.stages.includes(stage))
    throw new BadRequestException("That stage is not part of this category.");
  const ownerId = input.ownerId ?? client.counsellorId;
  await activeUser(context.db, ownerId);
  return {
    ...input,
    leadId: client.leadId,
    stage,
    ownerId,
    createdAt: context.now,
    history: [
      { at: context.now, text: "Case opened", actor: context.user.name },
    ],
  };
}

const caseResource: ResourceDefinition = {
  path: "cases",
  table: cases,
  module: "applications",
  create: dto.CaseDto,
  update: dto.CasePatch,
  search: ["serviceType", "country", "university", "programme"],
  sort: ["createdAt", "desc"],
  scope: byLead(cases.leadId),
  withheld: (user) =>
    hasFull(user, "applications") || can(user.role, "finance", "read")
      ? []
      : ["fee"],
  beforeCreate(input, context) {
    checkFee(context, input);
    return prepareCase(input, context);
  },
  afterCreate: (row, context) =>
    logActivity(context, row.leadId, "counselling", "Visa case opened", row.id),
  async beforeUpdate(patch, current, context) {
    checkFee(context, patch);
    if (patch.ownerId && patch.ownerId !== current.ownerId) {
      assertAssignee(context.user, patch.ownerId);
      await activeUser(context.db, patch.ownerId);
    }
    if (patch.stage) {
      const type = await visaType(context, current.category);
      if (!type.stages.includes(patch.stage))
        throw new BadRequestException(
          "That stage is not part of this category.",
        );
    }
    const dates = ((patch.deadlines ?? []) as Row[]).flatMap((next) => {
      const old = (current.deadlines as Row[]).find((d) => d.id === next.id);
      const text = !old
        ? `Date added: ${next.label}`
        : Boolean(old.done) !== Boolean(next.done)
          ? `${next.label} ${next.done ? "completed" : "reopened"}`
          : undefined;
      return text ? [{ at: context.now, text, actor: context.user.name }] : [];
    });
    const moves = (["stage", "status"] as const)
      .filter((k) => patch[k] && patch[k] !== current[k])
      .map((k) => ({
        at: context.now,
        text: `${k === "stage" ? "Stage" : "Status"} changed from ${current[k]} to ${patch[k]}`,
        actor: context.user.name,
      }));
    const changes = [...moves, ...dates];
    return changes.length
      ? { ...patch, history: [...current.history, ...changes] }
      : patch;
  },
  async afterUpdate(row, previous, context) {
    if (row.stage !== previous.stage)
      await logActivity(
        context,
        row.leadId,
        "stage",
        `Application moved to ${row.stage}`,
        row.id,
      );
  },
};

/** Timeline entries and notes are added, never rewritten. */
export async function checkTimelineTarget(input: Row, context: Context) {
  await assertLead(context.db, context.user, input.leadId);
  await findLead(context.db, input.leadId);
  if (input.caseId) {
    const [item] = await context.db
      .select()
      .from(cases)
      .where(eq(cases.id, input.caseId));
    if (item?.leadId !== input.leadId)
      throw new BadRequestException("The case belongs to someone else.");
  }
}

const activityResource: ResourceDefinition = {
  path: "activities",
  table: activities,
  module: "leads",
  create: dto.ActivityDto,
  search: ["text", "actor"],
  sort: ["at", "desc"],
  scope: byLead(activities.leadId),
  auditValues: false,
  async beforeCreate(input, context) {
    await checkTimelineTarget(input, context);
    return { ...input, actor: context.user.name, at: input.at ?? context.now };
  },
  async afterCreate(row, context) {
    await context.db
      .update(leads)
      .set({ lastActivityAt: context.now })
      .where(eq(leads.id, row.leadId));
  },
};

const noteResource: ResourceDefinition = {
  path: "notes",
  table: notes,
  module: "leads",
  create: dto.NoteDto,
  search: ["text", "author"],
  sort: ["at", "desc"],
  scope: byLead(notes.leadId),
  auditValues: false,
  async beforeCreate(input, context) {
    await checkTimelineTarget(input, context);
    return { ...input, author: context.user.name, at: context.now };
  },
};

export const peopleResources: ResourceDefinition[] = [
  contactResource,
  leadResource,
  profileResource(
    "study-profiles",
    studyProfiles,
    dto.StudyProfileDto,
    dto.StudyProfilePatch,
  ),
  profileResource(
    "work-profiles",
    workProfiles,
    dto.WorkProfileDto,
    dto.WorkProfilePatch,
  ),
  clientResource,
  visaTypeResource,
  caseResource,
  activityResource,
  noteResource,
];
