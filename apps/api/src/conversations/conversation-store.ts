import type { ConversationRecord } from '@marginalia/engine';

/** Injection token of the place conversations are kept. */
export const CONVERSATION_STORE = Symbol('ConversationStore');

/** Keeps conversations between requests. */
export interface ConversationStore {
  find(conversationId: string): Promise<ConversationRecord | undefined>;
  /** Stores a new conversation, or replaces the stored one with the same id. */
  save(record: ConversationRecord): Promise<void>;
}
