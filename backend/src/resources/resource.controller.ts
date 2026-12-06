import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Type,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiQuery, ApiTags } from "@nestjs/swagger";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import { validation } from "../common/validation.js";
import { ResourceService } from "./resource.service.js";
import type { ResourceDefinition, Row } from "./types.js";

/** Builds the REST controller of one resource. */
export function resourceController(
  definition: ResourceDefinition,
): Type<unknown> {
  @ApiTags(definition.path)
  @ApiBearerAuth()
  @Controller(definition.path)
  class ResourceController {
    constructor(readonly service: ResourceService) {}
  }

  const prototype = ResourceController.prototype as unknown as Row;
  const route = (
    name: string,
    handler: (this: ResourceController, ...args: never[]) => unknown,
    decorators: MethodDecorator[],
    params: ParameterDecorator[],
  ) => {
    prototype[name] = handler;
    params.forEach((decorate, index) => {
      decorate(prototype, name, index);
    });
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name)!;
    for (const decorate of decorators) decorate(prototype, name, descriptor);
  };

  route(
    "list",
    function (this: ResourceController, user: Principal, query: Row) {
      return this.service.list(definition, query, user);
    },
    [
      Get(),
      Require(definition.module, "read"),
      ...["search", "sort", "direction", "page", "pageSize"].map((name) =>
        ApiQuery({ name, required: false }),
      ),
    ],
    [CurrentUser(), Query()],
  );
  route(
    "get",
    function (this: ResourceController, user: Principal, id: string) {
      return this.service.get(definition, id, user);
    },
    [Get(":id"), Require(definition.module, "read")],
    [CurrentUser(), Param("id")],
  );

  const writeModule = definition.writeModule ?? definition.module;
  if (definition.create)
    route(
      "create",
      function (this: ResourceController, user: Principal, body: Row) {
        return this.service.create(definition, body, user);
      },
      [
        Post(),
        Require(writeModule, "create"),
        ApiBody({ type: definition.create }),
      ],
      [CurrentUser(), Body(validation(definition.create))],
    );
  if (definition.update)
    route(
      "update",
      function (
        this: ResourceController,
        user: Principal,
        id: string,
        body: Row,
      ) {
        return this.service.update(definition, id, body, user);
      },
      [
        Patch(":id"),
        Require(writeModule, "update"),
        ApiBody({ type: definition.update }),
      ],
      [CurrentUser(), Param("id"), Body(validation(definition.update))],
    );

  // Nest reads constructor types from this metadata.
  Reflect.defineMetadata(
    "design:paramtypes",
    [ResourceService],
    ResourceController,
  );
  Object.defineProperty(ResourceController, "name", {
    value: `${definition.path}Controller`,
  });
  return ResourceController;
}
