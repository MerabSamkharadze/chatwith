import type { CacheLifetime, Effort } from './model-request.js';

/** The model every part of the engine runs on. */
const MODEL = 'claude-opus-5-5';

export interface ModelSettings {
  model: string;
  effort: Effort;
  maxTokens: number;
}

/**
 * Model, effort and reply bound of each kind of call. The bound covers the
 * model's own thinking as well as the reply. It guards against a runaway
 * reply and is not a length to aim for: a reply that reaches it fails and is
 * paid for all the same, so each bound is several times the expected size.
 */
export const MODEL_SETTINGS = {
  chat: { model: MODEL, effort: 'medium', maxTokens: 16_000 },
  readingNotes: { model: MODEL, effort: 'medium', maxTokens: 32_000 },
  bookNotes: { model: MODEL, effort: 'medium', maxTokens: 32_000 },
  cast: { model: MODEL, effort: 'medium', maxTokens: 16_000 },
  facetReport: { model: MODEL, effort: 'high', maxTokens: 64_000 },
  profile: { model: MODEL, effort: 'high', maxTokens: 96_000 },
  exemplars: { model: MODEL, effort: 'medium', maxTokens: 16_000 },
  card: { model: MODEL, effort: 'medium', maxTokens: 16_000 },
  judge: { model: MODEL, effort: 'medium', maxTokens: 16_000 },
} as const satisfies Record<string, ModelSettings>;

/** Who a conversation is held for: how its cost is booked and how long its prompt is stored. */
export interface ConversationUse {
  purpose: string;
  cacheLifetime: CacheLifetime;
}

/** People pause for minutes between letters, so their conversations pay for the long lifetime. */
export const READER_CONVERSATION: ConversationUse = { purpose: 'chat', cacheLifetime: '1h' };

/** An evaluation sends its letters back to back. */
export const EVALUATION_CONVERSATION: ConversationUse = {
  purpose: 'eval.chat',
  cacheLifetime: '5m',
};
