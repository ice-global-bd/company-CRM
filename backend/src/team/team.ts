/** Staff accounts: invitations, roles and access. */
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { IsEmail } from "class-validator";
import { and, count, eq, ne, sql } from "drizzle-orm";
import { can } from "../access/policy.js";
import { AuditService } from "../audit/audit.service.js";
import { AuthService, publicUser } from "../auth/auth.service.js";
import { randomToken, sha256 } from "../auth/crypto.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import {
  Choice,
  OptBool,
  OptChoice,
  OptText,
  Text,
} from "../common/validation.js";
import { roleIds, userScopes, userStatuses } from "../config/lists.js";
import { DB, Db } from "../database/db.js";
import { users } from "../database/schema.js";
import { compact } from "../resources/resource.service.js";
import type { ResourceDefinition } from "../resources/types.js";

/** Everyone needs colleagues' names; the rest is for those who manage the team. */
export const userResource: ResourceDefinition = {
  path: "users",
  table: users,
  module: "self",
  search: ["name"],
  sort: ["name", "asc"],
  hidden: [
    "passwordHash",
    "mfaSecret",
    "mfaLastStep",
    "failedLogins",
    "lockedUntil",
    "inviteHash",
    "inviteExpiresAt",
  ],
  withheld: (user) =>
    can(user.role, "team", "read")
      ? []
      : [
          "email",
          "scope",
          "mfa",
          "lastLogin",
          "approvedBy",
          "reviewDue",
          "createdAt",
        ],
};

class InviteUserDto {
  @Text() name!: string;
  @ApiProperty() @IsEmail() email!: string;
  @Choice(roleIds) role!: string;
  @OptChoice(userScopes) scope?: string;
}
class UserPatch {
  @OptText() name?: string;
  @OptChoice(roleIds) role?: string;
  @OptChoice(userScopes) scope?: string;
  @OptChoice(userStatuses) status?: string;
  @OptBool() reviewDue?: boolean;
  @Text(500) reason!: string;
}
class ResetDto {
  @OptBool() removeSecondFactor?: boolean;
  @Text(500) reason!: string;
}

const privileged = ["owner", "sysadmin"];
const INVITE_DAYS = 3;

/** No email connector exists yet, so the link is handed to the person inviting. */
export function newInvite() {
  const token = randomToken();
  return {
    token,
    values: {
      inviteHash: sha256(token),
      inviteExpiresAt: new Date(
        Date.now() + INVITE_DAYS * 86_400_000,
      ).toISOString(),
    },
  };
}

function guardPrivileged(actor: Principal, ...roles: (string | undefined)[]) {
  if (actor.role !== "owner" && roles.some((r) => r && privileged.includes(r)))
    throw new ForbiddenException(
      "Only an owner may manage owner or administrator access.",
    );
}

@ApiTags("team")
@ApiBearerAuth()
@Controller("users")
export class TeamController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  private async find(id: string) {
    const [row] = await this.db.select().from(users).where(eq(users.id, id));
    if (!row) throw new NotFoundException("Staff member not found.");
    return row;
  }

  @Require("team", "create")
  @Post()
  async invite(@CurrentUser() actor: Principal, @Body() body: InviteUserDto) {
    guardPrivileged(actor, body.role);
    const invite = newInvite();
    const [row] = await this.db
      .insert(users)
      .values({
        ...body,
        email: body.email.toLowerCase(),
        approvedBy: actor.name,
        ...invite.values,
      })
      .returning();
    await this.audit.record(this.db, {
      actor: actor.name,
      action: "Invited a staff member",
      object: `users/${row!.id}`,
      module: "team",
      after: { email: row!.email, role: row!.role },
      sensitive: true,
    });
    return {
      user: compact(publicUser(row!)),
      inviteToken: invite.token,
      expiresAt: invite.values.inviteExpiresAt,
    };
  }

  @Require("team", "update")
  @Patch(":id")
  async update(
    @CurrentUser() actor: Principal,
    @Param("id") id: string,
    @Body() body: UserPatch,
  ) {
    const current = await this.find(id);
    const { reason, ...patch } = body;
    guardPrivileged(actor, current.role, patch.role);
    const roleChange = patch.role && patch.role !== current.role;
    const statusChange = patch.status && patch.status !== current.status;
    if (id === actor.id && (roleChange || statusChange || patch.scope))
      throw new ForbiddenException("You cannot change your own access.");
    if (statusChange && patch.status === "Active" && !current.passwordHash)
      throw new BadRequestException("The invitation has not been accepted.");
    if (current.role === "owner" && (roleChange || statusChange)) {
      const [others] = await this.db
        .select({ n: count() })
        .from(users)
        .where(
          and(
            eq(users.role, "owner"),
            eq(users.status, "Active"),
            ne(users.id, id),
          ),
        );
      if (!others!.n)
        throw new BadRequestException("At least one active owner must remain.");
    }
    const [row] = await this.db
      .update(users)
      .set({
        ...patch,
        approvedBy: roleChange || statusChange ? actor.name : sql`${users.approvedBy}`,
      })
      .where(eq(users.id, id))
      .returning();
    if (roleChange || statusChange) await this.auth.revokeAll(id);
    await this.audit.record(this.db, {
      actor: actor.name,
      action: "Changed staff access",
      object: `users/${id}`,
      module: "team",
      before: Object.fromEntries(
        Object.keys(patch).map((k) => [k, current[k as keyof typeof current]]),
      ),
      after: patch,
      reason,
      sensitive: true,
    });
    return compact(publicUser(row!));
  }

  /** A new one-time password link, for a lost password or an expired invitation. */
  @Require("team", "update")
  @Post(":id/reset-access")
  async reset(
    @CurrentUser() actor: Principal,
    @Param("id") id: string,
    @Body() body: ResetDto,
  ) {
    const current = await this.find(id);
    guardPrivileged(actor, current.role);
    if (id === actor.id)
      throw new ForbiddenException("Ask another administrator to do this.");
    const invite = newInvite();
    await this.db
      .update(users)
      .set({
        ...invite.values,
        ...(body.removeSecondFactor ? { mfa: false, mfaSecret: null } : {}),
      })
      .where(eq(users.id, id));
    await this.auth.revokeAll(id);
    await this.audit.record(this.db, {
      actor: actor.name,
      action: body.removeSecondFactor
        ? "Reset access and removed the second factor"
        : "Reset access",
      object: `users/${id}`,
      module: "team",
      reason: body.reason,
      sensitive: true,
    });
    return {
      inviteToken: invite.token,
      expiresAt: invite.values.inviteExpiresAt,
    };
  }
}
