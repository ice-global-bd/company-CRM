/** Listing, reading, creating and changing records, driven by a definition. */
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  ilike,
  or,
  SQL,
  sql,
} from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { AuditService } from "../audit/audit.service.js";
import type { Principal } from "../auth/principal.js";
import { DB, Db, Executor } from "../database/db.js";
import { MessagingService } from "../messaging/messaging.service.js";
import type { Context, ResourceDefinition, Row } from "./types.js";

const reserved = new Set(["search", "sort", "direction", "page", "pageSize"]);

const columns = (definition: ResourceDefinition) =>
  getTableColumns(definition.table) as Record<string, AnyPgColumn>;

/** Empty database values are left out, matching the frontend's optional fields. */
export const compact = (row: Row): Row =>
  Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null));

@Injectable()
export class ResourceService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
    private readonly messaging: MessagingService,
  ) {}

  private context(user: Principal, db: Executor = this.db): Context {
    return {
      db,
      user,
      now: new Date().toISOString(),
      messaging: this.messaging,
      later: [],
    };
  }

  private concealed(definition: ResourceDefinition, user: Principal) {
    return [...(definition.hidden ?? []), ...(definition.withheld?.(user) ?? [])];
  }

  private column(
    definition: ResourceDefinition,
    name: string,
    user: Principal,
  ) {
    const column = columns(definition)[name];
    if (!column || this.concealed(definition, user).includes(name))
      throw new BadRequestException(`Unknown field "${name}".`);
    return column;
  }

  private async shape(
    definition: ResourceDefinition,
    rows: Row[],
    context: Context,
  ) {
    const visible = rows.map((row) => {
      const copy = { ...row };
      for (const name of this.concealed(definition, context.user))
        delete copy[name];
      return copy;
    });
    const shaped = definition.present
      ? await definition.present(visible, context)
      : visible;
    return shaped.map(compact);
  }

  async list(
    definition: ResourceDefinition,
    query: Record<string, unknown>,
    user: Principal,
  ) {
    const single = (key: string) => {
      const value = query[key];
      if (value !== undefined && typeof value !== "string")
        throw new BadRequestException(`"${key}" may be given once.`);
      return value as string | undefined;
    };
    const number = (key: string, fallback: number, max: number) => {
      const value = Number(single(key) ?? fallback);
      if (!Number.isInteger(value) || value < 1 || value > max)
        throw new BadRequestException(`"${key}" must be from 1 to ${max}.`);
      return value;
    };
    const page = number("page", 1, 100_000);
    const pageSize = number("pageSize", 100, 500);
    const where: (SQL | undefined)[] = [definition.scope?.(user)];
    const search = single("search")?.trim();
    if (search) {
      const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      const matches = (definition.search ?? []).map((name) =>
        ilike(sql`${this.column(definition, name, user)}::text`, like),
      );
      where.push(matches.length ? or(...matches) : sql`false`);
    }
    for (const key of Object.keys(query)) {
      if (reserved.has(key)) continue;
      const value = single(key);
      if (!value) continue;
      const column = this.column(definition, key, user);
      where.push(
        definition.filters?.[key]?.(value) ??
          eq(sql`${column}::text`, value),
      );
    }
    const sortField = single("sort") ?? definition.sort[0];
    const direction = single("direction") ?? definition.sort[1];
    if (direction !== "asc" && direction !== "desc")
      throw new BadRequestException('"direction" must be asc or desc.');
    const order = direction === "asc" ? asc : desc;
    const condition = and(...where);
    const table = definition.table as PgTable;
    const [totals] = await this.db
      .select({ total: count() })
      .from(table)
      .where(condition);
    const rows = await this.db
      .select()
      .from(table)
      .where(condition)
      .orderBy(
        order(this.column(definition, sortField, user)),
        asc(Object.values(columns(definition))[0]!),
      )
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return {
      items: await this.shape(definition, rows as Row[], this.context(user)),
      total: totals!.total,
      page,
      pageSize,
    };
  }

  /** The stored row, if the user may open it. Otherwise "not found". */
  async find(
    definition: ResourceDefinition,
    id: string,
    user: Principal,
    db: Executor = this.db,
  ): Promise<Row> {
    const key = columns(definition).id ?? columns(definition).key!;
    const [row] = await db
      .select()
      .from(definition.table as PgTable)
      .where(and(eq(key, id), definition.scope?.(user)));
    if (!row) throw new NotFoundException("Record not found.");
    return row as Row;
  }

  async get(definition: ResourceDefinition, id: string, user: Principal) {
    const row = await this.find(definition, id, user);
    return (await this.shape(definition, [row], this.context(user)))[0]!;
  }

  async create(definition: ResourceDefinition, input: Row, user: Principal) {
    let later: (() => Promise<void>)[] = [];
    const created = await this.db.transaction(async (tx) => {
      const context = this.context(user, tx);
      later = context.later!;
      const values = definition.beforeCreate
        ? await definition.beforeCreate({ ...input }, context)
        : { ...input };
      const [row] = (await tx
        .insert(definition.table as PgTable)
        .values(values)
        .returning()) as Row[];
      await definition.afterCreate?.(row!, context);
      await this.audit.record(tx, {
        actor: user.name,
        action: "Created",
        object: `${definition.path}/${row!.id}`,
        module: definition.module,
        after: definition.auditValues === false ? undefined : input,
        sensitive: definition.sensitive,
      });
      return (await this.shape(definition, [row!], context))[0]!;
    });
    if (!later.length) return created;
    // The record is saved. Now the outside call, and the answer shows its result.
    for (const task of later) await task();
    const [fresh] = (await this.db
      .select()
      .from(definition.table as PgTable)
      .where(eq(columns(definition).id!, created.id))) as Row[];
    return (
      await this.shape(definition, [fresh ?? created], this.context(user))
    )[0]!;
  }

  async update(
    definition: ResourceDefinition,
    id: string,
    input: Row,
    user: Principal,
  ) {
    return this.db.transaction(async (tx) => {
      const context = this.context(user, tx);
      const current = await this.find(definition, id, user, tx);
      // Only the properties actually sent.
      const patch = Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      );
      const values = definition.beforeUpdate
        ? await definition.beforeUpdate({ ...patch }, current, context)
        : patch;
      let row = current;
      if (Object.keys(values).length) {
        const [saved] = (await tx
          .update(definition.table as PgTable)
          .set(values)
          .where(eq(columns(definition).id!, id))
          .returning()) as Row[];
        row = saved!;
      }
      await definition.afterUpdate?.(row, current, context);
      const keep = definition.auditValues !== false;
      await this.audit.record(tx, {
        actor: user.name,
        action: `Changed ${Object.keys(patch).join(", ") || "nothing"}`,
        object: `${definition.path}/${id}`,
        module: definition.module,
        before: keep
          ? Object.fromEntries(Object.keys(patch).map((k) => [k, current[k]]))
          : undefined,
        after: keep ? patch : undefined,
        sensitive: definition.sensitive,
      });
      return (await this.shape(definition, [row], context))[0]!;
    });
  }
}
