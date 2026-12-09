import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ConversationRecord } from '@marginalia/engine';
import type { ConversationStore } from './conversation-store.js';

const FILE_EXTENSION = '.json';

/**
 * Keeps each conversation as a JSON file in one folder. The files are written
 * only by this store, so they are read back without being checked.
 */
export class FileConversationStore implements ConversationStore {
  constructor(private readonly dir: string) {}

  async find(conversationId: string): Promise<ConversationRecord | undefined> {
    try {
      return await this.#read(this.#fileOf(conversationId));
    } catch (error) {
      if (isMissing(error)) return undefined;
      throw error;
    }
  }

  async list(personaId: string): Promise<ConversationRecord[]> {
    let files: string[];
    try {
      files = await readdir(this.dir);
    } catch (error) {
      if (isMissing(error)) return [];
      throw error;
    }
    const records = await Promise.all(
      files
        .filter((file) => file.endsWith(FILE_EXTENSION))
        .map((file) => this.#read(join(this.dir, file))),
    );
    return records.filter((record) => record.conversation.personaId === personaId);
  }

  async save(record: ConversationRecord): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(this.#fileOf(record.conversation.id), JSON.stringify(record), 'utf8');
  }

  async delete(conversationId: string): Promise<boolean> {
    try {
      await unlink(this.#fileOf(conversationId));
      return true;
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  }

  async #read(file: string): Promise<ConversationRecord> {
    return JSON.parse(await readFile(file, 'utf8')) as ConversationRecord;
  }

  #fileOf(conversationId: string): string {
    return join(this.dir, `${conversationId}${FILE_EXTENSION}`);
  }
}

/** Whether a file system call failed because the file or folder does not exist. */
function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
