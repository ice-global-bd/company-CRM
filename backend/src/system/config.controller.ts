/**
 * The Configuration page: who may open what, and whether each technical
 * setting is in place. Secret values are never sent to the browser; only
 * whether they are set.
 */
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  OnModuleInit,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { IsObject } from "class-validator";
import { eq } from "drizzle-orm";
import {
  accessLevels,
  cleanRoleAccess,
  currentRoleAccess,
  defaultAccess,
  isLocked,
  moduleKeys,
  setRoleAccess,
} from "../access/policy.js";
import { AuditService } from "../audit/audit.service.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { Text } from "../common/validation.js";
import { ENV, Env } from "../config/env.js";
import { roleIds } from "../config/lists.js";
import { DB, Db } from "../database/db.js";
import { settings } from "../database/schema.js";

export const ROLE_ACCESS_KEY = "role-access";

class RoleAccessDto {
  @ApiProperty({
    description: "Changes from the defaults, as { module: { role: level } }.",
  })
  @IsObject()
  access!: Record<string, Record<string, string>>;
  @Text(500) reason!: string;
}

@ApiTags("system")
@ApiBearerAuth()
@Controller("config")
export class ConfigController implements OnModuleInit {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly audit: AuditService,
  ) {}

  /** Applies saved role access as soon as the server starts. */
  async onModuleInit() {
    const [row] = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, ROLE_ACCESS_KEY));
    setRoleAccess(row?.value ?? {});
  }

  private roleAccess() {
    return {
      roles: roleIds,
      modules: moduleKeys,
      levels: accessLevels,
      defaults: Object.fromEntries(
        moduleKeys.map((m) => [
          m,
          Object.fromEntries(roleIds.map((r) => [r, defaultAccess(r, m)])),
        ]),
      ),
      locked: Object.fromEntries(
        moduleKeys.map((m) => [m, roleIds.filter((r) => isLocked(r, m))]),
      ),
      changes: currentRoleAccess(),
    };
  }

  @Require("settings")
  @Get("role-access")
  getRoleAccess() {
    return this.roleAccess();
  }

  @Require("settings", "update")
  @Put("role-access")
  async saveRoleAccess(
    @CurrentUser() user: Principal,
    @Body() body: RoleAccessDto,
  ) {
    // Only the owner changes what roles may open.
    if (user.role !== "owner")
      throw new BadRequestException("Only the owner can change role access.");
    const clean = cleanRoleAccess(body.access);
    await this.db.transaction(async (db) => {
      const [before] = await db
        .select()
        .from(settings)
        .where(eq(settings.key, ROLE_ACCESS_KEY));
      const row = {
        key: ROLE_ACCESS_KEY,
        value: clean,
        updatedAt: new Date().toISOString(),
        updatedBy: user.name,
      };
      await db
        .insert(settings)
        .values(row)
        .onConflictDoUpdate({ target: settings.key, set: row });
      await this.audit.record(db, {
        actor: user.name,
        action: "Changed role access",
        object: `settings/${ROLE_ACCESS_KEY}`,
        module: "settings",
        before: before?.value,
        after: clean,
        reason: body.reason,
        sensitive: true,
      });
    });
    setRoleAccess(clean);
    return this.roleAccess();
  }

  /** Whether each setting is in place. Never the values of secrets. */
  @Require("integrations")
  @Get("status")
  status() {
    const { env } = this;
    const set = (value: string) => Boolean(value);
    return {
      environment: env.production ? "production" : "development",
      database: env.databaseUrl ? "PostgreSQL server" : "Embedded (this computer only)",
      databaseSsl: env.databaseSsl,
      autoMigrate: env.autoMigrate,
      fileStorage:
        env.supabaseUrl && env.supabaseKey
          ? "Supabase Storage"
          : "Server disk (erased on Render restarts)",
      apiDocumentation: env.swagger,
      allowedOrigins: env.corsOrigins,
      baseCurrency: env.baseCurrency,
      secrets: {
        JWT_SECRET: env.jwtSecret.length >= 32 && Boolean(process.env.JWT_SECRET),
        ENCRYPTION_KEY:
          env.encryptionKey.length >= 32 && Boolean(process.env.ENCRYPTION_KEY),
        DATABASE_URL: set(env.databaseUrl),
        SUPABASE_URL: set(env.supabaseUrl),
        SUPABASE_SERVICE_ROLE_KEY: set(env.supabaseKey),
        META_APP_SECRET: set(env.meta.appSecret),
        META_VERIFY_TOKEN: set(env.meta.verifyToken),
        WHATSAPP_ACCESS_TOKEN: set(env.meta.whatsappToken),
        WHATSAPP_PHONE_NUMBER_ID: set(env.meta.whatsappPhoneId),
        MESSENGER_PAGE_TOKEN: set(env.meta.pageToken),
        MESSENGER_PAGE_ID: set(env.meta.pageId),
      },
      webhookPath: "/api/v1/webhooks/meta",
      graphVersion: env.meta.graphVersion,
    };
  }
}
