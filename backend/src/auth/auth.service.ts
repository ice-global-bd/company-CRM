import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { and, eq, isNull, ne } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { permissionsFor } from "../access/policy.js";
import { AuditService } from "../audit/audit.service.js";
import { ENV, Env } from "../config/env.js";
import type { RoleId } from "../config/lists.js";
import { DB, Db } from "../database/db.js";
import { sessions, users } from "../database/schema.js";
import {
  decrypt,
  encrypt,
  hashPassword,
  matchTotp,
  newTotpSecret,
  randomToken,
  sha256,
  verifyPassword,
} from "./crypto.js";
import type { Principal } from "./principal.js";

type UserRow = typeof users.$inferSelect;

const ACCESS_MINUTES = 15;
const SESSION_DAYS = 7;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const refused = () =>
  new UnauthorizedException("The email, password or code is not correct.");

export function publicUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as RoleId,
    scope: user.scope,
    mfa: user.mfa,
    status: user.status,
    lastLogin: user.lastLogin ?? undefined,
    approvedBy: user.approvedBy ?? undefined,
    reviewDue: user.reviewDue,
  };
}

const later = (ms: number) => new Date(Date.now() + ms).toISOString();

@Injectable()
export class AuthService {
  private readonly key: Uint8Array;
  /** Compared against when the email is unknown, so timing gives nothing away. */
  private readonly decoy = hashPassword(randomToken());

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly audit: AuditService,
  ) {
    this.key = new TextEncoder().encode(env.jwtSecret);
  }

  private sign(claims: Record<string, string>, minutes: number) {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${minutes}m`)
      .sign(this.key);
  }

  private async claims(token: string, use: "access" | "mfa") {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ["HS256"],
      });
      if (payload.use === use) return payload;
    } catch {
      // Falls through to the single refusal below.
    }
    throw new UnauthorizedException("The session is not valid. Sign in again.");
  }

  async authenticate(token: string): Promise<Principal> {
    const claims = await this.claims(token, "access");
    const [row] = await this.db
      .select({ user: users, session: sessions })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.id, String(claims.sid)));
    if (
      !row ||
      row.session.revokedAt ||
      row.session.expiresAt < new Date().toISOString() ||
      row.user.status !== "Active"
    )
      throw new UnauthorizedException("The session has ended. Sign in again.");
    const { id, name, email, role } = row.user;
    return { id, name, email, role: role as RoleId, sessionId: row.session.id };
  }

  private async failed(user: UserRow) {
    const count = user.failedLogins + 1;
    const lock = count >= MAX_FAILURES;
    await this.db
      .update(users)
      .set({
        failedLogins: lock ? 0 : count,
        lockedUntil: lock ? later(LOCK_MINUTES * 60_000) : null,
      })
      .where(eq(users.id, user.id));
    if (lock)
      await this.audit.record(this.db, {
        actor: "System",
        action: "Account locked after repeated failed sign-in",
        object: user.email,
        module: "team",
        source: "system",
        sensitive: true,
      });
  }

  private assertUsable(user: UserRow) {
    if (user.status !== "Active") throw refused();
    if (user.lockedUntil && user.lockedUntil > new Date().toISOString())
      throw new UnauthorizedException(
        "Too many attempts. Wait a few minutes and try again.",
      );
  }

  async login(email: string, password: string, userAgent?: string) {
    // A development account must not work if its database is ever moved to production.
    if (this.env.production && !email.includes("@")) throw refused();
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()));
    if (!user?.passwordHash) {
      await verifyPassword(password, await this.decoy);
      throw refused();
    }
    this.assertUsable(user);
    if (!(await verifyPassword(password, user.passwordHash))) {
      await this.failed(user);
      throw refused();
    }
    if (user.mfa)
      return {
        mfaRequired: true as const,
        challengeToken: await this.sign({ sub: user.id, use: "mfa" }, 5),
      };
    return this.startSession(user, userAgent);
  }

  async secondFactor(challenge: string, code: string, userAgent?: string) {
    const claims = await this.claims(challenge, "mfa");
    const user = await this.user(String(claims.sub));
    this.assertUsable(user);
    const step = user.mfaSecret
      ? matchTotp(
          decrypt(user.mfaSecret, this.env.encryptionKey),
          code,
          user.mfaLastStep,
        )
      : null;
    if (step === null) {
      await this.failed(user);
      throw refused();
    }
    await this.db
      .update(users)
      .set({ mfaLastStep: step })
      .where(eq(users.id, user.id));
    return this.startSession(user, userAgent);
  }

  private async user(id: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    if (!user) throw refused();
    return user;
  }

  private async tokens(user: UserRow, sessionId: string, secret: string) {
    return {
      accessToken: await this.sign(
        { sub: user.id, sid: sessionId, use: "access" },
        ACCESS_MINUTES,
      ),
      refreshToken: `${sessionId}.${secret}`,
      expiresInSeconds: ACCESS_MINUTES * 60,
      user: publicUser(user),
      permissions: permissionsFor(user.role as RoleId),
    };
  }

  private async startSession(user: UserRow, userAgent?: string) {
    const secret = randomToken();
    const [session] = await this.db
      .insert(sessions)
      .values({
        userId: user.id,
        tokenHash: sha256(secret),
        expiresAt: later(SESSION_DAYS * 86_400_000),
        userAgent: userAgent?.slice(0, 200),
      })
      .returning();
    const lastLogin = new Date().toISOString();
    await this.db
      .update(users)
      .set({ lastLogin, failedLogins: 0, lockedUntil: null })
      .where(eq(users.id, user.id));
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Signed in",
      object: user.email,
      module: "team",
    });
    return this.tokens({ ...user, lastLogin }, session!.id, secret);
  }

  /** Each refresh token works once. Presenting an old one ends the session. */
  async refresh(token: string) {
    const [sessionId = "", secret = ""] = token.split(".");
    const [session] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.id, sessionId));
    const ended = () =>
      new UnauthorizedException("The session has ended. Sign in again.");
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date().toISOString()
    )
      throw ended();
    const next = randomToken();
    const rotated = await this.db
      .update(sessions)
      .set({ tokenHash: sha256(next) })
      .where(
        and(
          eq(sessions.id, session.id),
          eq(sessions.tokenHash, sha256(secret)),
        ),
      )
      .returning();
    if (!rotated.length) {
      await this.revoke(session.id);
      throw ended();
    }
    const user = await this.user(session.userId);
    if (user.status !== "Active") throw ended();
    return this.tokens(user, session.id, next);
  }

  async revoke(sessionId: string) {
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(sessions.id, sessionId));
  }

  async revokeAll(userId: string, except?: string) {
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(
        and(
          eq(sessions.userId, userId),
          isNull(sessions.revokedAt),
          except ? ne(sessions.id, except) : undefined,
        ),
      );
  }

  async me(principal: Principal) {
    return {
      user: publicUser(await this.user(principal.id)),
      permissions: permissionsFor(principal.role),
    };
  }

  async changePassword(principal: Principal, current: string, next: string) {
    const user = await this.user(principal.id);
    if (
      !user.passwordHash ||
      !(await verifyPassword(current, user.passwordHash))
    )
      throw new BadRequestException("The current password is not correct.");
    await this.db
      .update(users)
      .set({ passwordHash: await hashPassword(next) })
      .where(eq(users.id, user.id));
    await this.revokeAll(user.id, principal.sessionId);
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Changed own password",
      object: user.email,
      module: "team",
      sensitive: true,
    });
  }

  /** Only ever the signed-in person's own photo. Judged by content, not by its label. */
  async setPhoto(principal: Principal, photo: string | null) {
    const data = photo?.match(
      /^data:image\/(?:jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/,
    )?.[1];
    const start = data && Buffer.from(data, "base64").toString("hex", 0, 8);
    if (
      photo !== null &&
      !(start?.startsWith("ffd8ff") || start === "89504e470d0a1a0a")
    )
      throw new BadRequestException("Choose a JPG or PNG photo.");
    await this.db
      .update(users)
      .set({ photo })
      .where(eq(users.id, principal.id));
    await this.audit.record(this.db, {
      actor: principal.name,
      action: photo ? "Changed own photo" : "Removed own photo",
      object: `users/${principal.id}`,
      module: "team",
    });
  }

  /** Sets a password from a one-time link: a new invitation or a reset. */
  async acceptInvite(token: string, password: string) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.inviteHash, sha256(token)));
    if (
      !user?.inviteExpiresAt ||
      user.inviteExpiresAt < new Date().toISOString() ||
      !["Invited", "Active"].includes(user.status)
    )
      throw new BadRequestException("This link is not valid or has expired.");
    await this.db
      .update(users)
      .set({
        passwordHash: await hashPassword(password),
        status: "Active",
        inviteHash: null,
        inviteExpiresAt: null,
        failedLogins: 0,
        lockedUntil: null,
      })
      .where(eq(users.id, user.id));
    await this.revokeAll(user.id);
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Set password from a one-time link",
      object: user.email,
      module: "team",
      sensitive: true,
    });
  }

  async setupMfa(principal: Principal) {
    const user = await this.user(principal.id);
    if (user.mfa)
      throw new BadRequestException("The second factor is already on.");
    const secret = newTotpSecret();
    await this.db
      .update(users)
      .set({ mfaSecret: encrypt(secret, this.env.encryptionKey) })
      .where(eq(users.id, user.id));
    const label = encodeURIComponent(`ICE Global CRM:${user.email}`);
    return {
      secret,
      otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=ICE%20Global%20CRM`,
    };
  }

  async enableMfa(principal: Principal, code: string) {
    const user = await this.user(principal.id);
    const step = user.mfaSecret
      ? matchTotp(decrypt(user.mfaSecret, this.env.encryptionKey), code)
      : null;
    if (step === null) throw new BadRequestException("The code is not correct.");
    await this.db
      .update(users)
      .set({ mfa: true, mfaLastStep: step })
      .where(eq(users.id, user.id));
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Turned on the second factor",
      object: user.email,
      module: "team",
      sensitive: true,
    });
  }
}
