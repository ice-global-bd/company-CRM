import {
  Body,
  Controller,
  Inject,
  NotFoundException,
  Param,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { ArrayNotEmpty, ArrayUnique, IsIn } from "class-validator";
import { eq } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import { randomToken, sha256 } from "../auth/crypto.js";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { Text } from "../common/validation.js";
import { apiScopes } from "../config/lists.js";
import { DB, Db } from "../database/db.js";
import { apiClients } from "../database/schema.js";
import { compact } from "../resources/resource.service.js";
import type { ResourceDefinition } from "../resources/types.js";

export const apiClientResource: ResourceDefinition = {
  path: "api-clients",
  table: apiClients,
  module: "integrations",
  search: ["name"],
  sort: ["createdAt", "desc"],
  hidden: ["keyHash"],
};

class ApiClientDto {
  @Text() name!: string;
  @ApiProperty({ enum: apiScopes, isArray: true })
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn([...apiScopes], { each: true })
  scopes!: string[];
}

@ApiTags("api-clients")
@ApiBearerAuth()
@Controller("api-clients")
export class ApiClientsController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  /** The key is returned here once and is never readable again. */
  @Require("integrations", "create")
  @Post()
  async create(@CurrentUser() user: Principal, @Body() body: ApiClientDto) {
    const key = `icecrm_${randomToken()}`;
    const [row] = await this.db
      .insert(apiClients)
      .values({
        ...body,
        keyHash: sha256(key),
        masked: `icecrm_…${key.slice(-4)}`,
      })
      .returning();
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Created an API key",
      object: `api-clients/${row!.id}`,
      module: "integrations",
      after: body,
      sensitive: true,
    });
    const { keyHash: _, ...client } = row!;
    return { client: compact(client), key };
  }

  @Require("integrations", "update")
  @Post(":id/revoke")
  async revoke(@CurrentUser() user: Principal, @Param("id") id: string) {
    const [row] = await this.db
      .update(apiClients)
      .set({ status: "Revoked" })
      .where(eq(apiClients.id, id))
      .returning();
    if (!row) throw new NotFoundException("API key not found.");
    await this.audit.record(this.db, {
      actor: user.name,
      action: "Revoked an API key",
      object: `api-clients/${id}`,
      module: "integrations",
      sensitive: true,
    });
    const { keyHash: _, ...client } = row;
    return compact(client);
  }
}
