import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { and, asc, eq, max } from "drizzle-orm";
import type { Response } from "express";
import { assertLead } from "../access/scope.js";
import { AuditService } from "../audit/audit.service.js";
import { sha256 } from "../auth/crypto.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { Choice, OptText, OptTime, Text } from "../common/validation.js";
import { maxFileBytes, reviewStatuses } from "../config/lists.js";
import { DB, Db, Executor } from "../database/db.js";
import {
  documentComments,
  documentLog,
  documents,
  documentVersions,
} from "../database/schema.js";
import { findLead, logActivity } from "../resources/helpers.js";
import { ResourceService } from "../resources/resource.service.js";
import { checkPlacement, documentResource } from "./documents.resource.js";
import { inspect, UploadedBytes } from "./file-types.js";
import { STORAGE, Storage } from "./storage.js";

class UploadDto {
  @Text(80) leadId!: string;
  @OptText(80) caseId?: string;
  @OptText(80) requirementId?: string;
  @Text() name!: string;
  @Text(60) category!: string;
  @OptText(2000) description?: string;
  @OptTime() expiresAt?: string;
}
class VersionDto {
  @OptTime() expiresAt?: string;
}
class ReviewDto {
  @Choice(reviewStatuses) status!: string;
  @OptText(2000) comment?: string;
}
class CommentDto {
  @Text(2000) text!: string;
}

const Upload = () =>
  UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: maxFileBytes, files: 1 } }),
  );

@ApiTags("documents")
@ApiBearerAuth()
@Controller("documents")
export class DocumentsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(STORAGE) private readonly storage: Storage,
    private readonly resources: ResourceService,
    private readonly audit: AuditService,
  ) {}

  private find(id: string, user: Principal) {
    return this.resources.find(documentResource, id, user);
  }

  private async note(
    db: Executor,
    documentId: string,
    user: Principal,
    action: string,
  ) {
    await db
      .insert(documentLog)
      .values({ documentId, by: user.name, action });
  }

  private async store(documentId: string, file: UploadedBytes | undefined) {
    const found = inspect(file);
    const storageKey = `${documentId}/${randomUUID()}.${found.extension}`;
    await this.storage.put(storageKey, file!.buffer, found.mimeType);
    return {
      ...found,
      storageKey,
      sha256: sha256(file!.buffer),
      sizeKb: Math.max(1, Math.round(file!.size / 1024)),
    };
  }

  /**
   * Every category already given to a document, so staff can reuse each
   * other's. Only the names, never which client they belong to.
   */
  @Require("documents")
  @Get("categories")
  async categories() {
    const rows = await this.db
      .selectDistinct({ category: documents.category })
      .from(documents)
      .orderBy(asc(documents.category));
    return { categories: rows.map((r) => r.category) };
  }

  @Require("documents", "create")
  @ApiConsumes("multipart/form-data")
  @Upload()
  @Post()
  async upload(
    @CurrentUser() user: Principal,
    @Body() body: UploadDto,
    @UploadedFile() file?: UploadedBytes,
  ) {
    await assertLead(this.db, user, body.leadId);
    const lead = await findLead(this.db, body.leadId);
    await checkPlacement(this.db, body);
    const id = randomUUID();
    const stored = await this.store(id, file);
    const at = new Date().toISOString();
    await this.db.transaction(async (db) => {
      await db.insert(documents).values({
        ...body,
        id,
        clientId: lead.clientId,
        type: stored.type,
        sizeKb: stored.sizeKb,
        uploadedAt: at,
        uploadedBy: user.name,
        uploadedVia: "CRM",
      });
      await db.insert(documentVersions).values({
        documentId: id,
        n: 1,
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        sizeKb: stored.sizeKb,
        storageKey: stored.storageKey,
        sha256: stored.sha256,
        at,
        by: user.name,
      });
      await this.note(db, id, user, "Uploaded");
      await logActivity(
        { db, user, now: at },
        body.leadId,
        "document",
        `Document uploaded: ${body.name}`,
        body.caseId,
      );
      await this.audit.record(db, {
        actor: user.name,
        action: "Uploaded a document",
        object: `documents/${id}`,
        module: "documents",
        sensitive: true,
      });
    });
    return this.resources.get(documentResource, id, user);
  }

  /** A replacement file. Earlier versions are kept. */
  @Require("documents", "update")
  @ApiConsumes("multipart/form-data")
  @Upload()
  @Post(":id/versions")
  async replace(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: VersionDto,
    @UploadedFile() file?: UploadedBytes,
  ) {
    await this.find(id, user);
    const stored = await this.store(id, file);
    const at = new Date().toISOString();
    await this.db.transaction(async (db) => {
      const [current] = await db
        .select()
        .from(documents)
        .where(eq(documents.id, id))
        .for("update");
      const [latest] = await db
        .select({ n: max(documentVersions.n) })
        .from(documentVersions)
        .where(eq(documentVersions.documentId, id));
      const n = (latest?.n ?? 0) + 1;
      await db.insert(documentVersions).values({
        documentId: id,
        n,
        fileName: stored.fileName,
        mimeType: stored.mimeType,
        sizeKb: stored.sizeKb,
        storageKey: stored.storageKey,
        sha256: stored.sha256,
        at,
        by: user.name,
      });
      await db
        .update(documents)
        .set({
          type: stored.type,
          sizeKb: stored.sizeKb,
          status: "Submitted",
          expiresAt: body.expiresAt ?? current!.expiresAt,
          uploadedAt: at,
          uploadedBy: user.name,
        })
        .where(eq(documents.id, id));
      await this.note(db, id, user, `Uploaded version ${n}`);
      await this.audit.record(db, {
        actor: user.name,
        action: `Replaced a document (version ${n})`,
        object: `documents/${id}`,
        module: "documents",
        sensitive: true,
      });
    });
    return this.resources.get(documentResource, id, user);
  }

  /** The only way to read a file. Every view and download is logged. */
  @Require("documents")
  @Get(":id/versions/:n/file")
  async file(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Param("n", ParseIntPipe) n: number,
    @Query("disposition") disposition: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.find(id, user);
    const [version] = await this.db
      .select()
      .from(documentVersions)
      .where(
        and(eq(documentVersions.documentId, id), eq(documentVersions.n, n)),
      );
    if (!version) throw new BadRequestException("No such version.");
    const data = await this.storage.get(version.storageKey);
    const inline = disposition === "inline";
    await this.note(
      this.db,
      id,
      user,
      `${inline ? "Viewed" : "Downloaded"} version ${n}`,
    );
    response.setHeader("cache-control", "private, no-store");
    response.setHeader("x-content-type-options", "nosniff");
    return new StreamableFile(data, {
      type: version.mimeType,
      length: data.length,
      disposition: `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(version.fileName)}`,
    });
  }

  @Require("documents", "update")
  @Post(":id/review")
  async review(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: ReviewDto,
  ) {
    const current = await this.find(id, user);
    if (
      ["Needs correction", "Rejected"].includes(body.status) &&
      !body.comment
    )
      throw new BadRequestException("Say what needs to be put right.");
    await this.db.transaction(async (db) => {
      await db
        .update(documents)
        .set({ status: body.status })
        .where(eq(documents.id, id));
      if (body.comment)
        await db
          .insert(documentComments)
          .values({ documentId: id, by: user.name, text: body.comment });
      await this.note(db, id, user, `Marked ${body.status}`);
      await this.audit.record(db, {
        actor: user.name,
        action: "Reviewed a document",
        object: `documents/${id}`,
        module: "documents",
        before: current.status,
        after: body.status,
        sensitive: true,
      });
    });
    return this.resources.get(documentResource, id, user);
  }

  @Require("documents", "update")
  @Post(":id/comments")
  async comment(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: CommentDto,
  ) {
    await this.find(id, user);
    await this.db
      .insert(documentComments)
      .values({ documentId: id, by: user.name, text: body.text });
    await this.note(this.db, id, user, "Added a note");
    return this.resources.get(documentResource, id, user);
  }
}
