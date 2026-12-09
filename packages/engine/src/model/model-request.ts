import { createHash } from 'node:crypto';
import { z } from 'zod';

export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
/** How hard the model works on a reply. */
export type Effort = (typeof EFFORTS)[number];

export const CACHE_LIFETIMES = ['5m', '1h'] as const;
/** How long a stored prompt prefix stays readable. */
export type CacheLifetime = (typeof CACHE_LIFETIMES)[number];

/** A part of the standing instructions. */
export interface SystemBlock {
  text: string;
  /** Marks the end of a prefix that later requests repeat word for word. */
  endsCachedPrefix?: boolean;
}

export interface ModelMessage {
  /** `system` carries instructions that belong to one point of the conversation. */
  role: 'user' | 'assistant' | 'system';
  text: string;
}

/** Prompt caching of one request. */
export interface CachePolicy {
  lifetime: CacheLifetime;
  /** Whether the conversation itself is stored, for the turn that follows. */
  conversation: boolean;
}

export interface ModelRequest {
  /** What the call is for; names its entries in the usage ledger. */
  purpose: string;
  model: string;
  effort: Effort;
  /** Upper bound of the reply, the model's own thinking included. */
  maxTokens: number;
  system: SystemBlock[];
  messages: ModelMessage[];
  /** When given, the reply is a JSON document of this shape. */
  format?: z.ZodType;
  /** Absent means nothing is stored for reuse. */
  cache?: CachePolicy;
}

/**
 * A mark of what a request asks. Two requests with the same mark ask the same
 * thing of the same model in the same way, so the reply to one serves for the other.
 */
export function requestFingerprint({
  model,
  effort,
  system,
  messages,
  format,
}: ModelRequest): string {
  const asked = {
    model,
    effort,
    system: system.map((block) => block.text),
    messages: messages.map(({ role, text }) => ({ role, text })),
    format: format && z.toJSONSchema(format),
  };
  return createHash('sha256').update(JSON.stringify(asked)).digest('hex');
}
