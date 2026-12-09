import type { ConversationRecord } from '@marginalia/engine';

/** Injection token of the place conversations are kept. */
export const CONVERSATION_STORE = Symbol('ConversationStore');

/** Keeps conversations between requests. */
export interface ConversationStore {
  find(conversationId: string): Promise<ConversationRecord | undefined>;
  /** The conversations held with a persona, in no particular order. */
  list(personaId: string): Promise<ConversationRecord[]>;
  /** Stores a new conversation, or replaces the stored one with the same id. */
  save(record: ConversationRecord): Promise<void>;
  /** Removes a conversation for good; `false` when none is kept under this id. */
  delete(conversationId: string): Promise<boolean>;
}
