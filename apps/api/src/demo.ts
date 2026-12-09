import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { sampleReplies, ScriptedGateway, writeSampleWorkspace } from '@marginalia/engine/sample';
import { AppModule } from './app.module.js';
import { configureApp, DEFAULT_PORT } from './app.setup.js';

/**
 * Starts the API over the sample voice with scripted replies, so that the
 * interface can be tried without a model key. Nothing here costs anything.
 */

/** Folder the sample workspace is written to; conversations of earlier runs stay in it. */
const DEMO_WORKSPACE_FOLDER = 'marginalia-demo';
/** Pause between the pieces of a scripted reply, so that it arrives like a written one. */
const PIECE_DELAY_MS = 40;

const workspace = await writeSampleWorkspace(join(tmpdir(), DEMO_WORKSPACE_FOLDER));
const gateway = new ScriptedGateway(sampleReplies, { pieceDelayMs: PIECE_DELAY_MS });
const app = await NestFactory.create(AppModule.forRoot({ workspace, gateway }));
configureApp(app);
await app.listen(DEFAULT_PORT);
