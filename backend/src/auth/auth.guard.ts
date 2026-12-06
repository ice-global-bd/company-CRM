import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Action, can, ModuleKey } from "../access/policy.js";
import { AuthService } from "./auth.service.js";
import { PUBLIC, REQUIRE } from "./decorators.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, targets)) return true;
    const request = context.switchToHttp().getRequest();
    const header: string = request.headers.authorization ?? "";
    if (!header.startsWith("Bearer "))
      throw new UnauthorizedException("Sign in is required.");
    request.user = await this.auth.authenticate(header.slice(7));
    const need = this.reflector.getAllAndOverride<{
      module: ModuleKey;
      action: Action;
    }>(REQUIRE, targets);
    if (!need || !can(request.user.role, need.module, need.action))
      throw new ForbiddenException("Your role does not allow this.");
    return true;
  }
}
