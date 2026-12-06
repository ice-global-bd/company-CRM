import {
  applyDecorators,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ApiSecurity } from "@nestjs/swagger";
import { eq } from "drizzle-orm";
import { sha256 } from "../auth/crypto.js";
import type { ApiScope } from "../config/lists.js";
import { DB, Db } from "../database/db.js";
import { apiClients } from "../database/schema.js";

export type Client = typeof apiClients.$inferSelect;

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const key = request.headers["x-api-key"];
    const [client] =
      typeof key === "string"
        ? await this.db
            .select()
            .from(apiClients)
            .where(eq(apiClients.keyHash, sha256(key)))
        : [];
    if (client?.status !== "Active")
      throw new UnauthorizedException("A valid API key is required.");
    const scope = this.reflector.get<ApiScope>("crm:scope", context.getHandler());
    if (!scope || !client.scopes.includes(scope))
      throw new ForbiddenException("This key does not have that scope.");
    await this.db
      .update(apiClients)
      .set({ lastUsedAt: new Date().toISOString() })
      .where(eq(apiClients.id, client.id));
    request.apiClient = client;
    return true;
  }
}

export const Scope = (scope: ApiScope) =>
  applyDecorators(
    SetMetadata("crm:scope", scope),
    UseGuards(ApiKeyGuard),
    ApiSecurity("api-key"),
  );

export const ApiCaller = createParamDecorator(
  (_: unknown, context: ExecutionContext): Client =>
    context.switchToHttp().getRequest().apiClient,
);
