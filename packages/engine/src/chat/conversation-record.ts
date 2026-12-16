import type { Conversation } from '@marginalia/contract';
import type { ToolStep } from '../model/model-request.js';

/** What stands behind one reply of the persona. */
export interface ReplyTrace {
  /** The persona's message the trace belongs to. */
  messageId: string;
  /** The build that spoke. */
  buildId: string;
  /**
   * The tools the model used before it answered, in order; absent when it used none. Later
   * turns show them back to the model as they were, so that the conversation only grows.
   */
  toolSteps?: ToolStep[];
  /** The model's output, word for word; later turns show it back to the model as it was. */
  modelOutput: string;
}

/** A conversation as the engine keeps it: what the reader sees, and what produced it. */
export interface ConversationRecord {
  conversation: Conversation;
  traces: ReplyTrace[];
}
