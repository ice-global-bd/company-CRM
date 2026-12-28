import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from "class-validator";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { AiService, providers } from "./ai.service.js";

const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const whole = (min: number, max: number) => [IsOptional(), IsInt(), Min(min), Max(max)];
const apply = (...decorators: (PropertyDecorator | MethodDecorator)[][]) =>
  (target: object, key: string) => {
    for (const group of decorators) for (const d of group) (d as PropertyDecorator)(target, key);
  };

class OfficeDto {
  @IsOptional() @IsArray() @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true })
  days?: number[];
  @IsOptional() @Matches(time) start?: string;
  @IsOptional() @Matches(time) end?: string;
}

class AiSettingsDto {
  @IsOptional() enabled?: boolean;
  @ApiProperty({ required: false, enum: providers }) @IsOptional() @IsIn([...providers]) provider?: (typeof providers)[number];
  @IsOptional() @IsString() @Length(2, 100) model?: string;
  /** Write-only: stored encrypted and never shown again. */
  @IsOptional() @IsString() @Length(20, 500) apiKey?: string;
  @IsOptional() @IsIn(["after_hours", "always"]) mode?: "after_hours" | "always";
  @ApiProperty({ type: OfficeDto, required: false }) @IsOptional() @IsObject() @ValidateNested() @Type(() => OfficeDto) office?: OfficeDto;
  @apply(whole(0, 168)) resumeAfterHours?: number;
  @apply(whole(1, 100)) maxPerConversationPerDay?: number;
  @apply(whole(1, 5000)) maxPerDay?: number;
  @apply(whole(0, 60)) delaySeconds?: number;
  @IsOptional() @IsString() @Length(0, 2000) instructions?: string;
  @IsOptional() @IsString() @Length(0, 500) closedMessage?: string;
  @IsOptional() @IsString() @Length(0, 300) firstReplyNote?: string;
}

/**
 * AI replies: only the owner and system administrator change them. The key never
 * comes back. Staff can see whether the AI is working, so the Inbox can say so.
 */
@ApiTags("ai replies")
@ApiBearerAuth()
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  private manager(user: Principal) {
    if (user.role !== "owner" && user.role !== "sysadmin")
      throw new ForbiddenException("Only the owner or system administrator changes AI replies.");
  }

  @Require("inbox")
  @Get("status")
  status() {
    return this.ai.status();
  }

  @Require("chatbot")
  @Get("settings")
  settings() {
    return this.ai.view();
  }

  @Require("chatbot", "update")
  @Put("settings")
  async save(@CurrentUser() user: Principal, @Body() body: AiSettingsDto) {
    this.manager(user);
    const current = await this.ai.view();
    if (body.enabled && !current.hasKey && !body.apiKey)
      throw new BadRequestException("Add an API key before turning the AI on.");
    if (body.provider && body.provider !== current.provider && !body.apiKey)
      throw new BadRequestException("A different provider needs its own key.");
    return this.ai.save(body, user);
  }

  /** A tiny real request: shows a wrong key or missing credit now, not at midnight. */
  @Require("chatbot", "update")
  @Post("check")
  async check(@CurrentUser() user: Principal) {
    this.manager(user);
    return this.ai.check(user);
  }
}
