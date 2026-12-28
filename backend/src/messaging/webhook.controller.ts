/**
 * The address Meta calls for WhatsApp, Messenger and Instagram. Open to the internet, so
 * nothing is read until the signature proves the request came from Meta.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  RawBodyRequest,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "../auth/decorators.js";
import { ChannelsService } from "./channels.service.js";
import { MessagingService } from "./messaging.service.js";

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

@ApiTags("messaging")
@Public()
@SkipThrottle()
@Controller("webhooks/meta")
export class WebhookController {
  constructor(
    private readonly channels: ChannelsService,
    private readonly messaging: MessagingService,
  ) {}

  /** Meta calls this once, when the address is saved in the developer app. */
  @Get()
  @Header("content-type", "text/plain")
  verify(
    @Query("hub.mode") mode?: string,
    @Query("hub.verify_token") token?: string,
    @Query("hub.challenge") challenge?: string,
  ) {
    const expected = this.channels.verifyToken;
    if (mode !== "subscribe" || !expected || !token || !same(token, expected))
      throw new ForbiddenException("The verify token does not match.");
    return String(challenge ?? "").slice(0, 200);
  }

  @Post()
  @HttpCode(200)
  async receive(@Req() request: RawBodyRequest<Request>) {
    const secret = this.channels.appSecret;
    if (!secret)
      throw new ServiceUnavailableException(
        "Meta messaging is not set up on this server.",
      );
    const given = request.header("x-hub-signature-256") ?? "";
    const expected = `sha256=${createHmac("sha256", secret)
      .update(request.rawBody ?? Buffer.alloc(0))
      .digest("hex")}`;
    if (!request.rawBody || !same(given, expected))
      throw new UnauthorizedException("The signature is not valid.");
    // A failure here answers 500, so Meta sends the same message again later.
    await this.messaging.handle(request.body);
    return { received: true };
  }
}
