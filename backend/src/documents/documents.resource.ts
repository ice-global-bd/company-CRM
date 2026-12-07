import { BadRequestException } from "@nestjs/common";
import { asc, eq, inArray } from "drizzle-orm";
import { byLead } from "../access/scope.js";
import { OptText, OptTime } from "../common/validation.js";
import type { Executor } from "../database/db.js";
import {
  cases,
  documentComments,
  documentLog,
  documents,
  documentVersions,
  visaTypes,
} from "../database/schema.js";
import type { ResourceDefinition, Row } from "../resources/types.js";

export class DocumentPatch {
  @OptText() name?: string;
  @OptText(60) category?: string;
  @OptText(2000) description?: string;
  @OptText(80) caseId?: string;
  @OptText(80) requirementId?: string;
  @OptTime() expiresAt?: string;
}

/** The case must belong to the same person, and the requirement to its category. */
export async function checkPlacement(db: Executor, record: Row) {
  if (!record.caseId) {
    if (record.requirementId)
      throw new BadRequestException("A requirement needs a visa case.");
    return undefined;
  }
  const [item] = await db
    .select()
    .from(cases)
    .where(eq(cases.id, record.caseId));
  if (item?.leadId !== record.leadId)
    throw new BadRequestException("The case belongs to someone else.");
  if (record.requirementId) {
    const [type] = await db
      .select()
      .from(visaTypes)
      .where(eq(visaTypes.id, item!.category));
    if (!type?.requirements.some((r) => r.id === record.requirementId))
      throw new BadRequestException(
        "That requirement is not on this visa checklist.",
      );
  }
  return item;
}

/** Adds the versions, comments and access log the frontend shows. */
export async function presentDocuments(rows: Row[], db: Executor) {
  const ids = rows.map((r) => r.id as string);
  if (!ids.length) return rows;
  const versions = await db
    .select()
    .from(documentVersions)
    .where(inArray(documentVersions.documentId, ids))
    .orderBy(asc(documentVersions.n));
  const comments = await db
    .select()
    .from(documentComments)
    .where(inArray(documentComments.documentId, ids))
    .orderBy(asc(documentComments.at));
  const log = await db
    .select()
    .from(documentLog)
    .where(inArray(documentLog.documentId, ids))
    .orderBy(asc(documentLog.at));
  return rows.map((row) => ({
    ...row,
    versions: versions
      .filter((v) => v.documentId === row.id)
      .map(({ n, fileName, sizeKb, at, by }) => ({
        n,
        fileName,
        sizeKb,
        at,
        by,
        url: `/api/v1/documents/${row.id}/versions/${n}/file`,
      })),
    comments: comments
      .filter((c) => c.documentId === row.id)
      .map(({ at, by, text }) => ({ at, by, text })),
    log: log
      .filter((l) => l.documentId === row.id)
      .map(({ at, by, action }) => ({ at, by, action })),
  }));
}

export const documentResource: ResourceDefinition = {
  path: "documents",
  table: documents,
  module: "documents",
  update: DocumentPatch,
  search: ["name", "category", "description"],
  sort: ["uploadedAt", "desc"],
  scope: byLead(documents.leadId),
  sensitive: true,
  present: (rows, { db }) => presentDocuments(rows, db),
  async beforeUpdate(patch, current, context) {
    await checkPlacement(context.db, { ...current, ...patch });
    return patch;
  },
  async afterUpdate(row, _previous, context) {
    await context.db.insert(documentLog).values({
      documentId: row.id,
      by: context.user.name,
      action: "Changed details",
      at: context.now,
    });
  },
};
