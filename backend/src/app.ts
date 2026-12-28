import "reflect-metadata";
import { DynamicModule, INestApplication, Module } from "@nestjs/common";
import { APP_GUARD, HttpAdapterHost, NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import helmet from "helmet";
import { AiController } from "./ai/ai.controller.js";
import { AiService } from "./ai/ai.service.js";
import { AuditService } from "./audit/audit.service.js";
import { AuthController } from "./auth/auth.controller.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthService } from "./auth/auth.service.js";
import { ErrorsFilter } from "./common/errors.filter.js";
import { validation } from "./common/validation.js";
import { ENV, Env } from "./config/env.js";
import { Database, DB } from "./database/db.js";
import { DocumentsController } from "./documents/documents.controller.js";
import { documentResource } from "./documents/documents.resource.js";
import { createStorage, STORAGE } from "./documents/storage.js";
import { FinanceController } from "./finance/finance.controller.js";
import { financeResources } from "./finance/finance.resources.js";
import { FinanceService } from "./finance/finance.service.js";
import {
  ApiClientsController,
  apiClientResource,
} from "./integration/api-clients.js";
import { ApiKeyGuard } from "./integration/api-key.guard.js";
import { InboundController } from "./integration/inbound.controller.js";
import { ChannelsController } from "./messaging/channels.controller.js";
import { ChannelsService } from "./messaging/channels.service.js";
import { MessagingService } from "./messaging/messaging.service.js";
import { WebhookController } from "./messaging/webhook.controller.js";
import {
  PortalAdminController,
  PortalController,
} from "./portal/portal.controller.js";
import { PortalService } from "./portal/portal.service.js";
import { ReportsController } from "./reports/reports.controller.js";
import { peopleResources } from "./resources/definitions/people.js";
import { workResources } from "./resources/definitions/work.js";
import { resourceController } from "./resources/resource.controller.js";
import { ResourceService } from "./resources/resource.service.js";
import { ConfigController } from "./system/config.controller.js";
import { SystemController } from "./system/system.controller.js";
import { TeamController, userResource } from "./team/team.js";
import { WorkflowsController } from "./workflows/workflows.controller.js";

export const resources = [
  ...peopleResources,
  ...workResources,
  ...financeResources,
  documentResource,
  userResource,
  apiClientResource,
];

@Module({})
class AppModule {
  static forRoot(env: Env, database: Database): DynamicModule {
    return {
      module: AppModule,
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1200 }])],
      controllers: [
        AuthController,
        SystemController,
        ConfigController,
        TeamController,
        WorkflowsController,
        DocumentsController,
        FinanceController,
        ReportsController,
        ApiClientsController,
        InboundController,
        WebhookController,
        ChannelsController,
        AiController,
        PortalController,
        PortalAdminController,
        ...resources.map(resourceController),
      ],
      providers: [
        { provide: ENV, useValue: env },
        { provide: DB, useValue: database.db },
        { provide: STORAGE, useValue: createStorage(env) },
        ...(env.rateLimit
          ? [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
          : []),
        { provide: APP_GUARD, useClass: AuthGuard },
        AuditService,
        AuthService,
        ResourceService,
        FinanceService,
        PortalService,
        MessagingService,
        ChannelsService,
        AiService,
        ApiKeyGuard,
      ],
    };
  }
}

export async function createApp(
  env: Env,
  database: Database,
  options: { quiet?: boolean } = {},
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot(env, database),
    // The raw bytes are kept so Meta's signature can be checked.
    { rawBody: true, ...(options.quiet ? { logger: ["error" as const] } : {}) },
  );
  if (env.trustProxy) app.set("trust proxy", env.trustProxy);
  app.use(helmet({ contentSecurityPolicy: env.swagger ? false : undefined }));
  app.enableCors({ origin: env.corsOrigins, maxAge: 600 });
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(validation());
  app.useGlobalFilters(new ErrorsFilter(app.get(HttpAdapterHost).httpAdapter));
  if (env.swagger) {
    const config = new DocumentBuilder()
      .setTitle("ICE Global CRM API")
      .setVersion("0.1.0")
      .addBearerAuth()
      .addApiKey({ type: "apiKey", in: "header", name: "x-api-key" }, "api-key")
      .build();
    SwaggerModule.setup("api/docs", app, () =>
      SwaggerModule.createDocument(app, config),
    );
  }
  return app;
}
