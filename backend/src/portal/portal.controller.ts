import {
  Body,
  CanActivate,
  Controller,
  createParamDecorator,
  ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Param,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { IsEmail, IsString, Length } from "class-validator";
import { CurrentUser, Public, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { DB, Db } from "../database/db.js";
import { peopleResources } from "../resources/definitions/people.js";
import { ResourceService } from "../resources/resource.service.js";
import {
  MIN_PASSWORD,
  PortalPrincipal,
  PortalService,
  publicAccount,
} from "./portal.service.js";
import { portalView } from "./portal.view.js";

class PortalLoginDto {
  @ApiProperty() @IsString() @Length(1, 200) email!: string;
  @ApiProperty() @IsString() @Length(1, 200) password!: string;
}
class PortalLinkDto {
  @ApiProperty() @IsString() @Length(10, 200) token!: string;
  @ApiProperty({ minLength: MIN_PASSWORD })
  @IsString()
  @Length(MIN_PASSWORD, 200)
  password!: string;
}
class PortalInviteDto {
  @ApiProperty() @IsEmail() @Length(3, 200) email!: string;
}

/** Lets only a signed-in client through, and only as themselves. */
@Injectable()
class PortalGuard implements CanActivate {
  constructor(private readonly portal: PortalService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const header: string = request.headers.authorization ?? "";
    if (!header.startsWith("Bearer "))
      throw new UnauthorizedException("Please sign in to see your progress.");
    request.portal = await this.portal.authenticate(header.slice(7));
    return true;
  }
}

const CurrentClient = createParamDecorator(
  (_: unknown, context: ExecutionContext): PortalPrincipal =>
    context.switchToHttp().getRequest().portal,
);

const strict = { default: { limit: 10, ttl: 60_000 } };

/**
 * What clients themselves use. These routes skip the staff sign-in (staff
 * tokens mean nothing here) and are protected by the client's own session.
 */
@ApiTags("client portal")
@ApiBearerAuth()
@Public()
@Controller("portal")
export class PortalController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly portal: PortalService,
  ) {}

  @Throttle(strict)
  @Post("login")
  @HttpCode(200)
  login(@Body() body: PortalLoginDto) {
    return this.portal.login(body.email, body.password);
  }

  @Throttle(strict)
  @Post("set-password")
  @HttpCode(200)
  setPassword(@Body() body: PortalLinkDto) {
    return this.portal.acceptLink(body.token, body.password);
  }

  @UseGuards(PortalGuard)
  @Get("me")
  me(@CurrentClient() client: PortalPrincipal) {
    return portalView(this.db, client.clientId);
  }

  @UseGuards(PortalGuard)
  @Post("logout")
  @HttpCode(204)
  logout(@CurrentClient() client: PortalPrincipal) {
    return this.portal.logout(client.sessionId);
  }
}

const clientResource = peopleResources.find((r) => r.path === "clients")!;

/** Staff manage a client's access and preview exactly what the client sees. */
@ApiTags("client portal")
@ApiBearerAuth()
@Controller("clients/:id/portal")
export class PortalAdminController {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly portal: PortalService,
    private readonly resources: ResourceService,
  ) {}

  /** Refuses clients outside the person's own records. */
  private visible(id: string, user: Principal) {
    return this.resources.find(clientResource, id, user);
  }

  @Require("clients")
  @Get()
  async status(@CurrentUser() user: Principal, @Param("id") id: string) {
    await this.visible(id, user);
    return {
      account: publicAccount(await this.portal.account(id)),
      view: await portalView(this.db, id),
    };
  }

  @Require("clients", "update")
  @Post("link")
  async link(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: PortalInviteDto,
  ) {
    await this.visible(id, user);
    return this.portal.issueLink(id, body.email, user.name);
  }

  @Require("clients", "update")
  @Post("disable")
  @HttpCode(204)
  async disable(@CurrentUser() user: Principal, @Param("id") id: string) {
    await this.visible(id, user);
    await this.portal.disable(id, user.name);
  }
}
