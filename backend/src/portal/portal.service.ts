import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { and, eq, isNull, ne } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import {
  hashPassword,
  randomToken,
  sha256,
  verifyPassword,
} from "../auth/crypto.js";
import { DB, Db } from "../database/db.js";
import { portalAccounts, portalSessions } from "../database/schema.js";

type Account = typeof portalAccounts.$inferSelect;

/** The signed-in client. Only ever their own client record. */
export interface PortalPrincipal {
  accountId: string;
  clientId: string;
  sessionId: string;
}

const SESSION_DAYS = 14;
const LINK_DAYS = 7;
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
export const MIN_PASSWORD = 10;

const later = (ms: number) => new Date(Date.now() + ms).toISOString();
const refused = () =>
  new UnauthorizedException("The email or password is not correct.");
const ended = () =>
  new UnauthorizedException("Please sign in to see your progress.");

export function publicAccount(account: Account | undefined) {
  if (!account) return null;
  return {
    email: account.email,
    status: account.status,
    lastLogin: account.lastLogin ?? undefined,
    createdAt: account.createdAt,
    createdBy: account.createdBy,
    linkExpiresAt: account.inviteExpiresAt ?? undefined,
  };
}

/**
 * Client accounts and sessions. A session is an opaque token checked against
 * the database on every request; it is not a staff token and staff routes
 * refuse it.
 */
@Injectable()
export class PortalService {
  private readonly decoy = hashPassword(randomToken());

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  async account(clientId: string) {
    const [account] = await this.db
      .select()
      .from(portalAccounts)
      .where(eq(portalAccounts.clientId, clientId));
    return account;
  }

  /**
   * Creates the account, or gives an existing one a new password link (also
   * how a forgotten password is handled). No email is sent: staff pass the
   * link on, for example on WhatsApp.
   */
  async issueLink(clientId: string, email: string, actor: string) {
    const address = email.trim().toLowerCase();
    const [taken] = await this.db
      .select({ clientId: portalAccounts.clientId })
      .from(portalAccounts)
      .where(
        and(
          eq(portalAccounts.email, address),
          ne(portalAccounts.clientId, clientId),
        ),
      );
    if (taken)
      throw new BadRequestException(
        "Another client already signs in with this email.",
      );
    const token = randomToken();
    const link = {
      inviteHash: sha256(token),
      inviteExpiresAt: later(LINK_DAYS * 86_400_000),
    };
    const existing = await this.account(clientId);
    await this.db.transaction(async (db) => {
      if (existing)
        await db
          .update(portalAccounts)
          .set({
            ...link,
            email: address,
            status:
              existing.status === "Disabled"
                ? existing.passwordHash
                  ? "Active"
                  : "Invited"
                : existing.status,
          })
          .where(eq(portalAccounts.id, existing.id));
      else
        await db
          .insert(portalAccounts)
          .values({ ...link, clientId, email: address, createdBy: actor });
      await this.audit.record(db, {
        actor,
        action: existing
          ? "Issued a new client portal password link"
          : "Invited a client to the client portal",
        object: `clients/${clientId}`,
        module: "clients",
        sensitive: true,
      });
    });
    return { token, expiresAt: link.inviteExpiresAt };
  }

  async disable(clientId: string, actor: string) {
    const account = await this.account(clientId);
    if (!account)
      throw new BadRequestException("This client has no portal access.");
    await this.db.transaction(async (db) => {
      await db
        .update(portalAccounts)
        .set({ status: "Disabled", inviteHash: null, inviteExpiresAt: null })
        .where(eq(portalAccounts.id, account.id));
      await db
        .update(portalSessions)
        .set({ revokedAt: new Date().toISOString() })
        .where(
          and(
            eq(portalSessions.accountId, account.id),
            isNull(portalSessions.revokedAt),
          ),
        );
      await this.audit.record(db, {
        actor,
        action: "Turned off client portal access",
        object: `clients/${clientId}`,
        module: "clients",
        sensitive: true,
      });
    });
  }

  async acceptLink(token: string, password: string) {
    const [account] = await this.db
      .select()
      .from(portalAccounts)
      .where(eq(portalAccounts.inviteHash, sha256(token)));
    if (
      !account?.inviteExpiresAt ||
      account.inviteExpiresAt < new Date().toISOString() ||
      account.status === "Disabled"
    )
      throw new BadRequestException(
        "This link is not valid or has expired. Ask your counsellor for a new one.",
      );
    await this.db
      .update(portalAccounts)
      .set({
        passwordHash: await hashPassword(password),
        status: "Active",
        inviteHash: null,
        inviteExpiresAt: null,
        failedLogins: 0,
        lockedUntil: null,
      })
      .where(eq(portalAccounts.id, account.id));
    await this.db
      .update(portalSessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(portalSessions.accountId, account.id));
    await this.audit.record(this.db, {
      actor: "Client portal",
      action: "Client set a portal password",
      object: `clients/${account.clientId}`,
      module: "clients",
      source: "system",
      sensitive: true,
    });
    return { email: account.email };
  }

  private async failed(account: Account) {
    const count = account.failedLogins + 1;
    const lock = count >= MAX_FAILURES;
    await this.db
      .update(portalAccounts)
      .set({
        failedLogins: lock ? 0 : count,
        lockedUntil: lock ? later(LOCK_MINUTES * 60_000) : null,
      })
      .where(eq(portalAccounts.id, account.id));
  }

  async login(email: string, password: string) {
    const [account] = await this.db
      .select()
      .from(portalAccounts)
      .where(eq(portalAccounts.email, email.trim().toLowerCase()));
    if (!account?.passwordHash || account.status !== "Active") {
      await verifyPassword(password, await this.decoy);
      throw refused();
    }
    if (account.lockedUntil && account.lockedUntil > new Date().toISOString())
      throw new UnauthorizedException(
        "Too many attempts. Wait a few minutes and try again.",
      );
    if (!(await verifyPassword(password, account.passwordHash))) {
      await this.failed(account);
      throw refused();
    }
    const secret = randomToken();
    const expiresAt = later(SESSION_DAYS * 86_400_000);
    const [session] = await this.db
      .insert(portalSessions)
      .values({ accountId: account.id, tokenHash: sha256(secret), expiresAt })
      .returning();
    await this.db
      .update(portalAccounts)
      .set({
        lastLogin: new Date().toISOString(),
        failedLogins: 0,
        lockedUntil: null,
      })
      .where(eq(portalAccounts.id, account.id));
    return { token: `${session!.id}.${secret}`, expiresAt };
  }

  async authenticate(token: string): Promise<PortalPrincipal> {
    const [sessionId = "", secret = ""] = token.split(".");
    if (!sessionId || !secret) throw ended();
    const [row] = await this.db
      .select({ session: portalSessions, account: portalAccounts })
      .from(portalSessions)
      .innerJoin(
        portalAccounts,
        eq(portalAccounts.id, portalSessions.accountId),
      )
      .where(eq(portalSessions.id, sessionId));
    if (
      !row ||
      row.session.tokenHash !== sha256(secret) ||
      row.session.revokedAt ||
      row.session.expiresAt < new Date().toISOString() ||
      row.account.status !== "Active"
    )
      throw ended();
    return {
      accountId: row.account.id,
      clientId: row.account.clientId,
      sessionId: row.session.id,
    };
  }

  async logout(sessionId: string) {
    await this.db
      .update(portalSessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(portalSessions.id, sessionId));
  }
}
