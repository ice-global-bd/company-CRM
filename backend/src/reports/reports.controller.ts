/** Record counts, reminders and nothing that needs a rule nobody has decided. */
import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { and, count, eq, gte, inArray, isNotNull, lt, lte, ne, SQL, sql } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { can } from "../access/policy.js";
import { byLead, ownClients, ownRecordsOnly, visibleLeadIds } from "../access/scope.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { DB, Db } from "../database/db.js";
import {
  appointments,
  cases,
  clients,
  documents,
  handoffs,
  leads,
  tasks,
} from "../database/schema.js";

const DOCUMENT_DAYS = 60;
const DEADLINE_DAYS = 14;

const ownTasks = (user: Principal) =>
  ownRecordsOnly(user)
    ? sql`(${tasks.ownerId} = ${user.id} or ${tasks.leadId} in ${visibleLeadIds(user)})`
    : undefined;

@ApiTags("reports")
@ApiBearerAuth()
@Controller()
export class ReportsController {
  constructor(@Inject(DB) private readonly db: Db) {}

  private async counts(table: PgTable, column: AnyPgColumn, where?: SQL) {
    const rows = await this.db
      .select({ key: column, total: count() })
      .from(table)
      .where(where)
      .groupBy(column);
    return rows.map((r) => ({ key: r.key ?? "Not set", total: r.total }));
  }

  /** Counts only, limited to what the signed-in user may open. */
  @Require("reports")
  @ApiQuery({ name: "from", required: false })
  @ApiQuery({ name: "to", required: false })
  @Get("reports/summary")
  async summary(
    @CurrentUser() user: Principal,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const moment = (value: string | undefined) => {
      if (!value) return undefined;
      if (Number.isNaN(Date.parse(value)))
        throw new BadRequestException("Dates must be in ISO 8601 form.");
      return new Date(value).toISOString();
    };
    const since = moment(from);
    const until = moment(to);
    const during = (column: AnyPgColumn) =>
      and(
        since ? gte(column, since) : undefined,
        until ? lt(column, until) : undefined,
      );
    const within: Record<string, unknown> = {};
    if (can(user.role, "leads", "read")) {
      const where = and(byLead(leads.id)(user), during(leads.createdAt));
      within.leads = {
        byStage: await this.counts(leads, leads.stageId, where),
        bySource: await this.counts(leads, leads.source, where),
        byDestination: await this.counts(leads, leads.destination, where),
        byType: await this.counts(leads, leads.type, where),
        byOwner: await this.counts(leads, leads.ownerId, where),
        byLostReason: await this.counts(
          leads,
          leads.lostReason,
          and(where, eq(leads.stageId, "lost")),
        ),
      };
    }
    if (can(user.role, "tasks", "read")) {
      const where = and(ownTasks(user), during(tasks.dueAt));
      within.tasks = {
        byState: await this.counts(tasks, tasks.state, where),
        overdue: await this.counts(
          tasks,
          tasks.ownerId,
          and(
            where,
            ne(tasks.state, "Done"),
            lt(tasks.dueAt, new Date().toISOString()),
          ),
        ),
      };
      within.appointments = {
        byStatus: await this.counts(
          appointments,
          appointments.status,
          and(byLead(appointments.leadId)(user), during(appointments.start)),
        ),
      };
    }
    if (can(user.role, "applications", "read")) {
      const where = and(byLead(cases.leadId)(user), during(cases.createdAt));
      within.cases = {
        byCategory: await this.counts(cases, cases.category, where),
        byStage: await this.counts(cases, cases.stage, where),
        byStatus: await this.counts(cases, cases.status, where),
        byCountry: await this.counts(cases, cases.country, where),
      };
    }
    if (can(user.role, "documents", "read"))
      within.documents = {
        byStatus: await this.counts(
          documents,
          documents.status,
          and(byLead(documents.leadId)(user), during(documents.uploadedAt)),
        ),
      };
    if (can(user.role, "inbox", "read"))
      within.handoffs = {
        byStatus: await this.counts(
          handoffs,
          handoffs.status,
          and(
            ownRecordsOnly(user) ? eq(handoffs.assigneeId, user.id) : undefined,
            during(handoffs.createdAt),
          ),
        ),
      };
    return within;
  }

  /** Worked out when asked, so no scheduled job or paid queue is needed. */
  @Require("tasks")
  @Get("reminders")
  async reminders(@CurrentUser() user: Principal) {
    const ahead = (days: number) =>
      new Date(Date.now() + days * 86_400_000).toISOString();
    const now = new Date().toISOString();
    const items: {
      kind: string;
      title: string;
      due: string;
      overdue: boolean;
      href: string;
    }[] = [];
    const add = (kind: string, title: string, due: string, href: string) =>
      items.push({ kind, title, due, overdue: due < now, href });

    for (const t of await this.db
      .select()
      .from(tasks)
      .where(
        and(ownTasks(user), ne(tasks.state, "Done"), lt(tasks.dueAt, now)),
      ))
      add("task", t.title, t.dueAt, "/tasks");

    if (can(user.role, "documents", "read"))
      for (const d of await this.db
        .select()
        .from(documents)
        .where(
          and(
            byLead(documents.leadId)(user),
            isNotNull(documents.expiresAt),
            lte(documents.expiresAt, ahead(DOCUMENT_DAYS)),
          ),
        ))
        add(
          "document",
          `${d.name} expires`,
          d.expiresAt!,
          d.clientId ? `/clients/${d.clientId}` : `/leads/${d.leadId}`,
        );

    if (can(user.role, "clients", "update"))
      for (const c of await this.db
        .select()
        .from(clients)
        .where(
          and(
            ownClients(user),
            inArray(clients.status, ["Active", "On hold"]),
            isNotNull(clients.passportExpiry),
            lte(clients.passportExpiry, ahead(DOCUMENT_DAYS)),
          ),
        ))
        add(
          "passport",
          `Passport of ${c.fullName} expires`,
          c.passportExpiry!,
          `/clients/${c.id}`,
        );

    if (can(user.role, "applications", "read"))
      for (const item of await this.db
        .select()
        .from(cases)
        .where(
          and(
            byLead(cases.leadId)(user),
            inArray(cases.status, ["Active", "On hold"]),
          ),
        ))
        for (const d of item.deadlines)
          if (!d.done && new Date(d.date).toISOString() <= ahead(DEADLINE_DAYS))
            add(
              "deadline",
              d.label,
              new Date(d.date).toISOString(),
              `/clients/${item.clientId}`,
            );

    items.sort((a, b) => a.due.localeCompare(b.due));
    return { items };
  }
}
