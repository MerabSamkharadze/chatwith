import { join } from 'node:path';
import { Module } from '@nestjs/common';
import type { Workspace } from '@marginalia/engine';
import { WORKSPACE } from '../engine/engine.module.js';
import { CONVERSATION_STORE } from './conversation-store.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';
import { FileConversationStore } from './file-conversation-store.js';

/** Folder of the workspace's data in which conversations are kept. */
const CONVERSATIONS_FOLDER = 'conversations';

@Module({
  controllers: [ConversationsController],
  providers: [
    ConversationsService,
    {
      provide: CONVERSATION_STORE,
      useFactory: (workspace: Workspace) =>
        new FileConversationStore(join(workspace.dataDir, CONVERSATIONS_FOLDER)),
      inject: [WORKSPACE],
    },
  ],
})
export class ConversationsModule {}
