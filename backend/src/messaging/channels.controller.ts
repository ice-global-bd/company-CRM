import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  OnModuleInit,
  Param,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
} from "class-validator";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import {
  ChannelKind,
  channelKinds,
  ChannelsService,
  managesChannels,
} from "./channels.service.js";
import { MessagingService } from "./messaging.service.js";

class AccountDto {
  @ApiProperty({ enum: channelKinds })
  @IsIn(channelKinds)
  channel!: ChannelKind;
  @ApiProperty() @IsString() @Length(1, 80) name!: string;
  /** WhatsApp phone number id, Facebook page id or Instagram account id. */
  @ApiProperty()
  @Matches(/^\d{1,30}$/, { message: "The id is digits only, as Meta shows it." })
  externalId!: string;
  @ApiProperty() @IsString() @Length(20, 1000) token!: string;
  /** WhatsApp only: the business account the number belongs to. */
  @ApiProperty({ required: false })
  @IsOptional()
  @Matches(/^\d{1,30}$/, { message: "The id is digits only, as Meta shows it." })
  businessAccountId?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  memberIds?: string[];
}

class AccountPatch {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  name?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(20, 1000)
  token?: string;
  @ApiProperty({ required: false, enum: ["Active", "Paused"] })
  @IsOptional()
  @IsIn(["Active", "Paused"])
  status?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  memberIds?: string[];
}

class MetaAppDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(16, 200)
  appSecret?: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(16, 200)
  verifyToken?: string;
}

/**
 * WhatsApp numbers and Facebook pages: added, keyed and given to staff here.
 * Only the owner and system administrator change them; keys never come back.
 */
@ApiTags("messaging")
@ApiBearerAuth()
@Controller("channels")
export class ChannelsController implements OnModuleInit {
  constructor(
    private readonly channels: ChannelsService,
    private readonly messaging: MessagingService,
  ) {}

  onModuleInit() {
    return this.channels.load();
  }

  private manager(user: Principal) {
    if (!managesChannels(user.role))
      throw new ForbiddenException(
        "Only the owner or system administrator manages numbers and pages.",
      );
  }

  @Require("integrations")
  @Get()
  async list() {
    return {
      meta: this.channels.metaStatus(),
      accounts: await this.channels.list(),
    };
  }

  /** The numbers and pages this person works on, for the Inbox. */
  @Require("inbox")
  @Get("mine")
  mine(@CurrentUser() user: Principal) {
    return this.channels.mine(user);
  }

  @Require("integrations", "update")
  @Post()
  async create(@CurrentUser() user: Principal, @Body() body: AccountDto) {
    this.manager(user);
    const display = await this.messaging.check(
      body.channel,
      body.externalId,
      body.token,
    );
    await this.messaging.subscribe(
      body.channel,
      body.externalId,
      body.token,
      body.businessAccountId,
    );
    return this.channels.create({ ...body, display }, user);
  }

  @Require("integrations", "update")
  @Patch(":id")
  async update(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: AccountPatch,
  ) {
    this.manager(user);
    let display: string | undefined;
    if (body.token) {
      const current = await this.channels.get(id);
      display = await this.messaging.check(
        current.channel as ChannelKind,
        current.externalId,
        body.token,
      );
      await this.messaging.subscribe(
        current.channel as ChannelKind,
        current.externalId,
        body.token,
      );
    }
    return this.channels.update(id, { ...body, display }, user);
  }

  /** Asks Meta again whether the saved key still works. */
  @Require("integrations", "update")
  @Post(":id/check")
  async check(@CurrentUser() user: Principal, @Param("id") id: string) {
    this.manager(user);
    const current = await this.channels.get(id);
    const display = await this.messaging.check(
      current.channel as ChannelKind,
      current.externalId,
      this.channels.token(current),
    );
    await this.messaging.subscribe(
      current.channel as ChannelKind,
      current.externalId,
      this.channels.token(current),
    );
    return this.channels.update(id, { display }, user);
  }

  @Require("integrations", "update")
  @Put("meta-app")
  saveMeta(@CurrentUser() user: Principal, @Body() body: MetaAppDto) {
    this.manager(user);
    return this.channels.saveMeta(body, user);
  }
}
