/** Tasks, appointments, counselling references, inbox, content and read-only records. */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { and, eq, ne, notInArray, sql } from "drizzle-orm";
import {
  assertLead,
  byLead,
  ownRecordsOnly,
  visibleLeadIds,
} from "../../access/scope.js";
import {
  answers,
  appointments,
  assessments,
  audit,
  conversations,
  events,
  failures,
  handoffs,
  knowledge,
  messages,
  notifications,
  sources,
  tasks,
} from "../../database/schema.js";
import {
  activeUser,
  assertAssignee,
  findLead,
  logActivity,
  requireFull,
  without,
} from "../helpers.js";
import type { Context, ResourceDefinition, Row } from "../types.js";
import * as dto from "./work.dto.js";

async function checkOptionalLead(context: Context, leadId: string | undefined) {
  if (!leadId) return;
  await assertLead(context.db, context.user, leadId);
  await findLead(context.db, leadId);
}

const taskResource: ResourceDefinition = {
  path: "tasks",
  table: tasks,
  module: "tasks",
  create: dto.TaskDto,
  update: dto.TaskPatch,
  search: ["title", "notes", "outcome"],
  sort: ["dueAt", "asc"],
  scope: (user) =>
    ownRecordsOnly(user)
      ? sql`(${tasks.ownerId} = ${user.id}
          or ${tasks.leadId} in ${visibleLeadIds(user)}
          or (${tasks.ownerId} is null and ${tasks.leadId} is null))`
      : undefined,
  async beforeCreate(input, context) {
    await checkOptionalLead(context, input.leadId);
    assertAssignee(context.user, input.ownerId);
    if (input.ownerId) await activeUser(context.db, input.ownerId);
    return {
      ...input,
      completedAt: input.state === "Done" ? context.now : null,
    };
  },
  async afterCreate(row, context) {
    if (row.leadId)
      await logActivity(
        context,
        row.leadId,
        "task",
        `Task added: ${row.title}`,
      );
  },
  async beforeUpdate(patch, current, context) {
    if (patch.leadId) await checkOptionalLead(context, patch.leadId);
    if (patch.ownerId && patch.ownerId !== current.ownerId) {
      assertAssignee(context.user, patch.ownerId);
      await activeUser(context.db, patch.ownerId);
    }
    if (!patch.state || patch.state === current.state) return patch;
    return {
      ...patch,
      completedAt: patch.state === "Done" ? context.now : null,
    };
  },
  async afterUpdate(row, previous, context) {
    if (row.leadId && row.state === "Done" && previous.state !== "Done")
      await logActivity(
        context,
        row.leadId,
        "task",
        `Task completed: ${row.title}${row.outcome ? ` (${row.outcome})` : ""}`,
      );
  },
};

async function checkOverlap(context: Context, booking: Row, ignoreId?: string) {
  const start = new Date(booking.start);
  const end = new Date(start.getTime() + booking.minutes * 60_000);
  const [clash] = await context.db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.counsellorId, booking.counsellorId),
        notInArray(appointments.status, ["Cancelled", "No-show"]),
        sql`${appointments.start} < ${end.toISOString()}`,
        sql`${appointments.start} + make_interval(mins => ${appointments.minutes}) > ${start.toISOString()}`,
        ignoreId ? ne(appointments.id, ignoreId) : undefined,
      ),
    )
    .limit(1);
  if (clash)
    throw new ConflictException(
      "This counsellor already has a booking at that time. Send allowOverlap to book anyway.",
    );
}

const appointmentResource: ResourceDefinition = {
  path: "appointments",
  table: appointments,
  module: "tasks",
  create: dto.AppointmentDto,
  update: dto.AppointmentPatch,
  search: ["purpose", "channel"],
  sort: ["start", "asc"],
  scope: (user) =>
    ownRecordsOnly(user)
      ? sql`(${appointments.counsellorId} = ${user.id} or ${appointments.leadId} in ${visibleLeadIds(user)})`
      : undefined,
  async beforeCreate(input, context) {
    await assertLead(context.db, context.user, input.leadId);
    await findLead(context.db, input.leadId);
    await activeUser(context.db, input.counsellorId);
    if (!input.allowOverlap) await checkOverlap(context, input);
    return {
      ...without(input, "allowOverlap"),
      status: "Requested",
      history: [
        { at: context.now, text: "Requested", actor: context.user.name },
      ],
    };
  },
  afterCreate: (row, context) =>
    logActivity(
      context,
      row.leadId,
      "booking",
      `Appointment requested: ${row.purpose}`,
    ),
  async beforeUpdate(patch, current, context) {
    const next: Row = { ...current, ...patch };
    const moved = (["start", "minutes", "counsellorId"] as const).some(
      (k) =>
        patch[k] !== undefined &&
        (k === "start"
          ? Date.parse(patch[k]) !== Date.parse(current[k])
          : patch[k] !== current[k]),
    );
    if (patch.counsellorId && patch.counsellorId !== current.counsellorId)
      await activeUser(context.db, patch.counsellorId);
    if (moved && !patch.allowOverlap)
      await checkOverlap(context, next, current.id);
    if (patch.status === "Cancelled" && !next.cancelReason)
      throw new BadRequestException("A reason is needed to cancel.");
    const changes: string[] = [];
    if (moved) changes.push("Time or counsellor changed");
    if (patch.status && patch.status !== current.status)
      changes.push(`Status changed to ${patch.status}`);
    const values = without(patch, "allowOverlap");
    if (!changes.length) return values;
    return {
      ...values,
      history: [
        ...current.history,
        ...changes.map((text) => ({
          at: context.now,
          text,
          actor: context.user.name,
        })),
      ],
    };
  },
};

function checkVerifiedSource(record: Row) {
  if (record.status === "Verified" && !(record.url && record.checkedOn))
    throw new BadRequestException(
      "A source needs an address and a check date before it is Verified.",
    );
}

const sourceResource: ResourceDefinition = {
  path: "sources",
  table: sources,
  module: "knowledge",
  create: dto.SourceDto,
  update: dto.SourcePatch,
  search: ["title", "url", "country"],
  sort: ["title", "asc"],
  beforeCreate(input, context) {
    if (input.status === "Verified")
      requireFull(context.user, "knowledge", "verify a source");
    checkVerifiedSource(input);
    return input;
  },
  beforeUpdate(patch, current, context) {
    if (patch.status === "Verified" || current.status === "Verified")
      requireFull(context.user, "knowledge", "change a verified source");
    checkVerifiedSource({ ...current, ...patch });
    return patch;
  },
};

const assessmentResource: ResourceDefinition = {
  path: "assessments",
  table: assessments,
  module: "applications",
  create: dto.AssessmentDto,
  update: dto.AssessmentPatch,
  search: ["programme"],
  sort: ["generatedAt", "desc"],
  scope: byLead(assessments.leadId),
  async beforeCreate(input, context) {
    await assertLead(context.db, context.user, input.leadId);
    await findLead(context.db, input.leadId);
    return { ...input, generatedAt: context.now };
  },
  // A changed assessment has to be reviewed again.
  beforeUpdate: (patch) => ({ ...patch, counsellorOutcome: null }),
};

const conversationResource: ResourceDefinition = {
  path: "conversations",
  table: conversations,
  module: "inbox",
  create: dto.ConversationDto,
  update: dto.ConversationPatch,
  search: ["name"],
  sort: ["lastAt", "desc"],
  auditValues: false,
  scope: (user) =>
    ownRecordsOnly(user)
      ? sql`(${conversations.leadId} is null or ${conversations.leadId} in ${visibleLeadIds(user)})`
      : undefined,
  async beforeCreate(input, context) {
    await checkOptionalLead(context, input.leadId);
    return { ...input, lastAt: context.now };
  },
  async beforeUpdate(patch, current, context) {
    if (patch.leadId) await checkOptionalLead(context, patch.leadId);
    if (!patch.summary) return patch;
    // Who confirmed an AI summary is recorded by the server, never by the browser.
    const merged: Row = { ...(current.summary ?? {}), ...patch.summary };
    if (patch.summary.state === "confirmed") {
      merged.confirmedBy = context.user.name;
      merged.confirmedAt = context.now;
    } else {
      delete merged.confirmedBy;
      delete merged.confirmedAt;
      if (current.summary?.state === "confirmed" && !patch.summary.state)
        merged.state = "unconfirmed";
    }
    return { ...patch, summary: merged };
  },
};

const visibleConversations = (userId: Parameters<typeof visibleLeadIds>[0]) =>
  sql`${messages.conversationId} in (
    select ${conversations.id} from ${conversations}
    where ${conversations.leadId} is null
      or ${conversations.leadId} in ${visibleLeadIds(userId)})`;

const messageResource: ResourceDefinition = {
  path: "messages",
  table: messages,
  module: "inbox",
  create: dto.MessageDto,
  search: ["text"],
  sort: ["at", "asc"],
  auditValues: false,
  scope: (user) =>
    ownRecordsOnly(user) ? visibleConversations(user) : undefined,
  async beforeCreate(input, context) {
    const [conversation] = await context.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, input.conversationId));
    if (!conversation)
      throw new BadRequestException("The conversation does not exist.");
    if (conversation.leadId)
      await assertLead(context.db, context.user, conversation.leadId);
    return {
      ...input,
      authorName: context.user.name,
      at: context.now,
      // Nothing is claimed as sent until the channel accepts it.
      delivery: input.author === "staff" ? "failed" : null,
    };
  },
  async afterCreate(row, context) {
    const [conversation] = await context.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, row.conversationId));
    // WhatsApp and Messenger replies go out through Meta, once this is saved.
    const sends =
      row.author === "staff" &&
      conversation?.externalRef &&
      context.messaging?.canSend(conversation.channel);
    if (sends) {
      await context.db
        .update(messages)
        .set({ delivery: "sending" })
        .where(eq(messages.id, row.id));
      await context.db
        .update(conversations)
        .set({ lastAt: context.now, aiState: "paused" })
        .where(eq(conversations.id, row.conversationId));
      context.later?.push(() => context.messaging!.deliver(row.id));
      return;
    }
    await context.db
      .update(conversations)
      .set(
        row.author === "staff"
          ? {
              lastAt: context.now,
              aiState: "paused",
              windowNote:
                "Not delivered: this messaging channel is not connected.",
            }
          : { lastAt: context.now },
      )
      .where(eq(conversations.id, row.conversationId));
  },
};

const handoffResource: ResourceDefinition = {
  path: "handoffs",
  table: handoffs,
  module: "inbox",
  create: dto.HandoffDto,
  update: dto.HandoffPatch,
  search: ["person", "reason", "summary"],
  sort: ["createdAt", "desc"],
  scope: (user) =>
    ownRecordsOnly(user)
      ? sql`(${handoffs.assigneeId} = ${user.id} or (${handoffs.assigneeId} is null
          and (${handoffs.leadId} is null or ${handoffs.leadId} in ${visibleLeadIds(user)})))`
      : undefined,
  async beforeCreate(input, context) {
    await checkOptionalLead(context, input.leadId);
    return { ...input, createdAt: context.now };
  },
  async beforeUpdate(patch, current, context) {
    if (patch.leadId) await checkOptionalLead(context, patch.leadId);
    if (patch.assigneeId && patch.assigneeId !== current.assigneeId) {
      assertAssignee(context.user, patch.assigneeId);
      await activeUser(context.db, patch.assigneeId);
    }
    return patch;
  },
};

function checkKnowledge(record: Row, context: Context) {
  if (record.status === "Verified") {
    if (!(record.sourceUrl && record.lastVerified))
      throw new BadRequestException(
        "A record needs a source address and a date before it is Verified.",
      );
    requireFull(context.user, "knowledge", "save a verified record");
  }
  if (record.workflow === "Published" || record.workflow === "Archived")
    requireFull(
      context.user,
      "knowledge",
      "publish or change published content",
    );
}

const knowledgeResource: ResourceDefinition = {
  path: "knowledge",
  table: knowledge,
  module: "knowledge",
  create: dto.KnowledgeDto,
  update: dto.KnowledgePatch,
  search: ["title", "section", "country"],
  sort: ["title", "asc"],
  beforeCreate(input, context) {
    checkKnowledge(input, context);
    return { ...input, details: input.details ?? {} };
  },
  beforeUpdate(patch, current, context) {
    if (current.workflow === "Published")
      requireFull(context.user, "knowledge", "change published content");
    checkKnowledge({ ...current, ...patch }, context);
    return patch;
  },
};

const notificationResource: ResourceDefinition = {
  path: "notifications",
  table: notifications,
  module: "self",
  update: dto.NotificationPatch,
  sort: ["at", "desc"],
  hidden: ["userId"],
  scope: (user) => eq(notifications.userId, user.id),
};

const answerResource: ResourceDefinition = {
  path: "answers",
  table: answers,
  module: "chatbot",
  update: dto.AnswerPatch,
  search: ["question", "answer"],
  sort: ["id", "asc"],
};

const failureResource: ResourceDefinition = {
  path: "failures",
  table: failures,
  module: "integrations",
  update: dto.FailurePatch,
  search: ["reason"],
  sort: ["lastSeen", "desc"],
};

const eventResource: ResourceDefinition = {
  path: "events",
  table: events,
  module: "integrations",
  search: ["operation", "idempotencyRef"],
  sort: ["at", "desc"],
  hidden: ["apiClientId"],
};

const auditResource: ResourceDefinition = {
  path: "audit",
  table: audit,
  module: "audit",
  search: ["actor", "action", "object"],
  sort: ["at", "desc"],
  scope(user) {
    // The finance officer sees the finance trail only.
    if (user.role === "finance") return eq(audit.module, "finance");
    if (user.role === "counsellor")
      throw new ForbiddenException("Your role does not allow this.");
    return undefined;
  },
};

export const workResources: ResourceDefinition[] = [
  taskResource,
  appointmentResource,
  sourceResource,
  assessmentResource,
  conversationResource,
  messageResource,
  handoffResource,
  knowledgeResource,
  notificationResource,
  answerResource,
  failureResource,
  eventResource,
  auditResource,
];
