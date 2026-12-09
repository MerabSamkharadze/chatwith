import type { CacheLifetime } from './model-request.js';

/** Tokens one model run was billed for. */
export interface TokenUsage {
  model: string;
  /** Input that was neither read from nor written to the cache. */
  inputTokens: number;
  cacheWriteTokens: Record<CacheLifetime, number>;
  cacheReadTokens: number;
  outputTokens: number;
}
