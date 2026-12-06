/** Actions that touch several records at once. */
import {
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Param,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsObject, IsOptional, ValidateNested } from "class-validator";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { byLead } from "../access/scope.js";
import { AuditService } from "../audit/audit.service.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import {
  Choice,
  OptChoice,
  OptStrings,
  OptText,
  Text,
} from "../common/validation.js";
import { priorities } from "../config/lists.js";
import { visaCategoryIds } from "../config/visa.js";
import { DB, Db } from "../database/db.js";
import {
  assessments,
  cases,
  clients,
  documents,
  handoffs,
  leads,
} from "../database/schema.js";
import { peopleResources, prepareCase } from "../resources/definitions/people.js";
import { workResources } from "../resources/definitions/work.js";
import { activeUser, assertAssignee, logActivity } from "../resources/helpers.js";
import { compact, ResourceService } from "../resources/resource.service.js";

class FirstCaseDto {
  @Choice(visaCategoryIds) category!: string;
  @Text() country!: string;
  @Text() serviceType!: string;
  @OptText() university?: string;
  @OptText() programme?: string;
}

class ConvertDto {
  @Text(80) counsellorId!: string;
  @OptChoice(priorities) priority?: string;
  @OptStrings(20) teamIds?: string[];
  @ApiPropertyOptional({ type: FirstCaseDto })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => FirstCaseDto)
  case?: FirstCaseDto;
}

class OutcomeDto {
  @Text(5000) note!: string;
}

const named = (list: typeof peopleResources, path: string) =>
  list.find((d) => d.path === path)!;

@ApiTags("workflows")
@ApiBearerAuth()
@Controller()
export class WorkflowsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly resources: ResourceService,
    private readonly audit: AuditService,
  ) {}

  /** Turns a lead into a client without re-entering anything. */
  @Require("leads", "update")
  @Post("leads/:id/convert")
  async convert(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: ConvertDto,
  ) {
    const leadResource = named(peopleResources, "leads");
    await this.resources.find(leadResource, id, user);
    assertAssignee(user, body.counsellorId);
    return this.db.transaction(async (db) => {
      const [lead] = await db
        .select()
        .from(leads)
        .where(eq(leads.id, id))
        .for("update");
      if (lead!.clientId)
        throw new ConflictException("This lead is already a client.");
      await activeUser(db, body.counsellorId);
      for (const member of body.teamIds ?? []) await activeUser(db, member);
      const at = new Date().toISOString();
      const [client] = await db
        .insert(clients)
        .values({
          leadId: id,
          fullName: lead!.fullName,
          phone: lead!.phone,
          email: lead!.email,
          counsellorId: body.counsellorId,
          teamIds: body.teamIds ?? [],
          priority: body.priority,
          since: at,
          convertedFromLead: true,
        })
        .returning();
      await db
        .update(leads)
        .set({
          clientId: client!.id,
          stageId: "won",
          ownerId: body.counsellorId,
          lastActivityAt: at,
        })
        .where(eq(leads.id, id));
      await db
        .update(documents)
        .set({ clientId: client!.id })
        .where(eq(documents.leadId, id));
      const context = { db, user, now: at };
      await logActivity(context, id, "stage", "Converted to client");
      let visaCase: object | undefined;
      if (body.case) {
        const values = await prepareCase(
          { ...body.case, clientId: client!.id },
          context,
        );
        const [row] = await db
          .insert(cases)
          .values(values as typeof cases.$inferInsert)
          .returning();
        await logActivity(context, id, "counselling", "Visa case opened", row!.id);
        visaCase = compact(row!);
      }
      await this.audit.record(db, {
        actor: user.name,
        action: "Converted a lead to a client",
        object: `leads/${id}`,
        module: "clients",
        after: { clientId: client!.id },
      });
      return { client: compact(client!), case: visaCase };
    });
  }

  /** Possible duplicates for a person to judge. Records are never merged here. */
  @Require("leads")
  @Get("leads/:id/duplicates")
  async duplicates(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
  ) {
    const lead = await this.resources.find(
      named(peopleResources, "leads"),
      id,
      user,
    );
    const digits = String(lead.phone ?? "").replace(/\D/g, "").slice(-10);
    const matches = [
      digits.length >= 7
        ? sql`right(regexp_replace(coalesce(${leads.phone}, ''), '[^0-9]', '', 'g'), 10) = ${digits}`
        : undefined,
      lead.email
        ? sql`lower(${leads.email}) = ${String(lead.email).toLowerCase()}`
        : undefined,
    ].filter(Boolean);
    if (!matches.length) return { items: [] };
    const rows = await this.db
      .select()
      .from(leads)
      .where(and(ne(leads.id, id), or(...matches), byLead(leads.id)(user)));
    return { items: rows.map(compact) };
  }

  /** A counsellor records their own judgement on an assessment. */
  @Require("applications", "update")
  @Post("assessments/:id/outcome")
  async outcome(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: OutcomeDto,
  ) {
    const resource = named(workResources, "assessments");
    await this.resources.find(resource, id, user);
    await this.db.transaction(async (db) => {
      const counsellorOutcome = {
        by: user.name,
        at: new Date().toISOString(),
        note: body.note,
      };
      await db
        .update(assessments)
        .set({ counsellorOutcome })
        .where(eq(assessments.id, id));
      await this.audit.record(db, {
        actor: user.name,
        action: "Recorded a counsellor outcome",
        object: `assessments/${id}`,
        module: "applications",
        after: body.note,
      });
    });
    return this.resources.get(resource, id, user);
  }

  @Require("inbox", "update")
  @Post("handoffs/:id/claim")
  async claim(@CurrentUser() user: Principal, @Param("id") id: string) {
    const resource = named(workResources, "handoffs");
    await this.resources.find(resource, id, user);
    await this.db.transaction(async (db) => {
      const claimed = await db
        .update(handoffs)
        .set({ status: "Claimed", assigneeId: user.id })
        .where(and(eq(handoffs.id, id), eq(handoffs.status, "New")))
        .returning();
      if (!claimed.length)
        throw new ConflictException("Someone has already taken this handoff.");
      await this.audit.record(db, {
        actor: user.name,
        action: "Claimed a handoff",
        object: `handoffs/${id}`,
        module: "inbox",
      });
    });
    return this.resources.get(resource, id, user);
  }
}
