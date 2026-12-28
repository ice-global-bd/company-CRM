import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiProperty, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import {
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";
import { AuthService } from "./auth.service.js";
import { CurrentUser, Public, Require } from "./decorators.js";
import type { Principal } from "./principal.js";

class LoginDto {
  /** An email address. Development accounts may use a plain name. */
  @ApiProperty() @IsString() @Length(1, 200) email!: string;
  @ApiProperty() @IsString() @Length(1, 200) password!: string;
}
class CodeDto {
  @ApiProperty() @Matches(/^\d{6}$/) code!: string;
}
class SecondFactorDto extends CodeDto {
  @ApiProperty() @IsString() challengeToken!: string;
}
class RefreshDto {
  @ApiProperty() @IsString() @Length(10, 300) refreshToken!: string;
}
class PasswordDto {
  @ApiProperty() @IsString() @Length(1, 200) currentPassword!: string;
  @ApiProperty({ minLength: 12 }) @IsString() @Length(12, 200) newPassword!: string;
}
class PhotoDto {
  /** A square JPG or PNG as a data URL. Null removes the photo. */
  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((o: PhotoDto) => o.photo !== null)
  @IsString()
  @MaxLength(80_000)
  photo!: string | null;
}
class InviteDto {
  @ApiProperty() @IsString() @Length(10, 200) token!: string;
  @ApiProperty({ minLength: 12 }) @IsString() @Length(12, 200) password!: string;
}

const strict = { default: { limit: 10, ttl: 60_000 } };

@ApiTags("auth")
@ApiBearerAuth()
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(strict)
  @Post("login")
  @HttpCode(200)
  login(@Body() body: LoginDto, @Headers("user-agent") agent?: string) {
    return this.auth.login(body.email, body.password, agent);
  }

  @Public()
  @Throttle(strict)
  @Post("mfa")
  @HttpCode(200)
  mfa(@Body() body: SecondFactorDto, @Headers("user-agent") agent?: string) {
    return this.auth.secondFactor(body.challengeToken, body.code, agent);
  }

  @Public()
  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() body: RefreshDto) {
    return this.auth.refresh(body.refreshToken);
  }

  @Public()
  @Throttle(strict)
  @Post("accept-invite")
  @HttpCode(204)
  accept(@Body() body: InviteDto) {
    return this.auth.acceptInvite(body.token, body.password);
  }

  @Require("self", "update")
  @Post("logout")
  @HttpCode(204)
  logout(@CurrentUser() user: Principal) {
    return this.auth.revoke(user.sessionId);
  }

  @Require("self", "update")
  @Post("logout-all")
  @HttpCode(204)
  logoutAll(@CurrentUser() user: Principal) {
    return this.auth.revokeAll(user.id);
  }

  @Require("self")
  @Get("me")
  me(@CurrentUser() user: Principal) {
    return this.auth.me(user);
  }

  @Require("self", "update")
  @Post("password")
  @HttpCode(204)
  password(@CurrentUser() user: Principal, @Body() body: PasswordDto) {
    return this.auth.changePassword(
      user,
      body.currentPassword,
      body.newPassword,
    );
  }

  @Require("self", "update")
  @Post("photo")
  @HttpCode(204)
  photo(@CurrentUser() user: Principal, @Body() body: PhotoDto) {
    return this.auth.setPhoto(user, body.photo);
  }

  @Require("self", "update")
  @Post("mfa/setup")
  setup(@CurrentUser() user: Principal) {
    return this.auth.setupMfa(user);
  }

  @Require("self", "update")
  @Post("mfa/enable")
  @HttpCode(204)
  enable(@CurrentUser() user: Principal, @Body() body: CodeDto) {
    return this.auth.enableMfa(user, body.code);
  }
}
