import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ConversationRecord } from '@marginalia/engine';
import type { ConversationStore } from './conversation-store.js';

/**
 * Keeps each conversation as a JSON file in one folder. The files are written
 * only by this store, so they are read back without being checked.
 */
export class FileConversationStore implements ConversationStore {
  constructor(private readonly dir: string) {}

  async find(conversationId: string): Promise<ConversationRecord | undefined> {
    try {
      return JSON.parse(await readFile(this.#fileOf(conversationId), 'utf8')) as ConversationRecord;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
      throw error;
    }
  }

  async save(record: ConversationRecord): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(this.#fileOf(record.conversation.id), JSON.stringify(record), 'utf8');
  }

  #fileOf(conversationId: string): string {
    return join(this.dir, `${conversationId}.json`);
  }
}
