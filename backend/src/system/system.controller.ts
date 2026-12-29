import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { IsObject } from "class-validator";
import { count, desc, eq, ne, sql } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { CurrentUser, Public, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { Text } from "../common/validation.js";
import { ENV, Env } from "../config/env.js";
import { DB, Db } from "../database/db.js";
import { apiClients, events, failures, settings } from "../database/schema.js";
import { AI_KEY, AiService } from "../ai/ai.service.js";
import { META_APP_KEY } from "../messaging/channels.service.js";
import { MessagingService } from "../messaging/messaging.service.js";

class SettingDto {
  @ApiProperty() @IsObject() value!: Record<string, unknown>;
  @Text(500) reason!: string;
}

/** Services still to be connected. Each needs its own connector as well as keys. */
const pending = [
  ["email", "Email"],
  ["calendar", "Calendar"],
  ["accounting", "Accounting system"],
] as const;

@ApiTags("system")
@ApiBearerAuth()
@Controller()
export class SystemController {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly audit: AuditService,
    private readonly messaging: MessagingService,
    private readonly ai: AiService,
  ) {}

  @Public()
  @Get("health")
  async health() {
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      throw new ServiceUnavailableException("The database is not reachable.");
    }
    return { status: "ok" };
  }

  @Require("integrations")
  @Get("connections")
  async connections() {
    const [keys] = await this.db
      .select({ n: count() })
      .from(apiClients)
      .where(eq(apiClients.status, "Active"));
    const [last] = await this.db
      .select()
      .from(events)
      .orderBy(desc(events.at))
      .limit(1);
    const [open] = await this.db
      .select({ n: count() })
      .from(failures)
      .where(ne(failures.state, "Resolved"));
    const items = [
      {
        id: "website",
        name: "Website and chatbot",
        status: keys!.n && last ? "Connected" : "Not configured",
        lastEventAt: last?.at,
        errors: open!.n,
      },
      {
        id: "storage",
        name: this.env.supabaseKey
          ? "File storage (Supabase)"
          : "File storage (server disk)",
        status: this.env.supabaseUrl && this.env.supabaseKey
          ? "Connected"
          : "Not configured",
        errors: 0,
      },
      {
        id: "whatsapp",
        name: "WhatsApp",
        ...(await this.messaging.status("whatsapp")),
      },
      {
        id: "messenger",
        name: "Messenger",
        ...(await this.messaging.status("messenger")),
      },
      {
        id: "instagram",
        name: "Instagram",
        ...(await this.messaging.status("instagram")),
      },
      {
        id: "ai",
        name: "AI assistant",
        status: (await this.ai.status()).state === "working" ? "Connected" : "Not configured",
        errors: 0,
      },
      ...pending.map(([id, name]) => ({
        id,
        name,
        status: "Not configured",
        errors: 0,
      })),
    ];
    return { items, total: items.length, page: 1, pageSize: items.length };
  }

  private async read() {
    const rows = await this.db.select().from(settings);
    // Meta's secrets are encrypted, and still never listed.
    return Object.fromEntries(
      rows
        .filter((r) => r.key !== META_APP_KEY && r.key !== AI_KEY)
        .map((r) => [r.key, r.value]),
    );
  }

  private async write(key: string, body: SettingDto, user: Principal) {
    if (!/^[a-z][a-z0-9-]{1,59}$/.test(key))
      throw new BadRequestException("Setting names use a-z, 0-9 and dashes.");
    await this.db.transaction(async (db) => {
      const [before] = await db
        .select()
        .from(settings)
        .where(eq(settings.key, key));
      const row = {
        key,
        value: body.value,
        updatedAt: new Date().toISOString(),
        updatedBy: user.name,
      };
      await db
        .insert(settings)
        .values(row)
        .onConflictDoUpdate({ target: settings.key, set: row });
      await this.audit.record(db, {
        actor: user.name,
        action: "Changed a setting",
        object: `settings/${key}`,
        module: "settings",
        before: before?.value,
        after: body.value,
        reason: body.reason,
        sensitive: true,
      });
    });
    return { key, value: body.value };
  }

  @Require("settings")
  @Get("settings")
  settings() {
    return this.read();
  }

  @Require("settings", "update")
  @Put("settings/:key")
  save(
    @CurrentUser() user: Principal,
    @Param("key") key: string,
    @Body() body: SettingDto,
  ) {
    if (key === "chatbot")
      throw new BadRequestException("Use the chatbot settings route.");
    if (key === "role-access")
      throw new BadRequestException("Use the role access route.");
    if (key === META_APP_KEY)
      throw new BadRequestException("Use the WhatsApp and Messenger route.");
    if (key === AI_KEY)
      throw new BadRequestException("Use the AI replies route.");
    return this.write(key, body, user);
  }

  @Require("chatbot")
  @Get("chatbot/settings")
  async chatbot() {
    return (await this.read()).chatbot ?? {};
  }

  @Require("chatbot", "update")
  @Put("chatbot/settings")
  saveChatbot(@CurrentUser() user: Principal, @Body() body: SettingDto) {
    return this.write("chatbot", body, user);
  }
}
