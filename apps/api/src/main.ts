import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { anthropicGatewayOf, resolveWorkspace } from '@marginalia/engine';
import { AppModule } from './app.module.js';
import { configureApp, DEFAULT_PORT } from './app.setup.js';

const workspace = resolveWorkspace();
const app = await NestFactory.create(
  AppModule.forRoot({ workspace, gateway: anthropicGatewayOf(workspace) }),
);
configureApp(app);
await app.listen(app.get(ConfigService).get<string>('PORT') ?? DEFAULT_PORT);
