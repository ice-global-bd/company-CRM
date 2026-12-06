import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from "@nestjs/common";
import type { Action, ModuleKey } from "../access/policy.js";
import type { Principal } from "./principal.js";

export const PUBLIC = "crm:public";
export const REQUIRE = "crm:require";

/** No staff sign-in. The route must protect itself if it needs protection. */
export const Public = () => SetMetadata(PUBLIC, true);

/**
 * The permission a route needs. A route with neither this nor `Public` is
 * refused, so a forgotten decorator cannot open access.
 */
export const Require = (module: ModuleKey, action: Action = "read") =>
  SetMetadata(REQUIRE, { module, action });

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): Principal =>
    context.switchToHttp().getRequest().user,
);
