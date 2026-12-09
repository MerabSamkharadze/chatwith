import type { Conversation } from '@marginalia/contract';

/** What stands behind one reply of the persona. */
export interface ReplyTrace {
  /** The persona's message the trace belongs to. */
  messageId: string;
  /** The build that spoke. */
  buildId: string;
  /** The model's output, word for word; later turns show it back to the model as it was. */
  modelOutput: string;
}

/** A conversation as the engine keeps it: what the reader sees, and what produced it. */
export interface ConversationRecord {
  conversation: Conversation;
  traces: ReplyTrace[];
}
