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

export interface TextMessage {
  /** `system` carries instructions that belong to one point of the conversation. */
  role: 'user' | 'assistant' | 'system';
  text: string;
}

/** A tool the model may call while it works out a reply. */
export interface ToolDefinition {
  name: string;
  /** What the tool does and when to use it, for the model. */
  description: string;
  /** The shape of the arguments. */
  input: z.ZodObject;
}

/** The tools of a request. */
export interface ToolSet {
  definitions: readonly ToolDefinition[];
  /** When false the model may not call them on this request, so it has to answer. */
  callable: boolean;
}

/** One call of a tool, as the model asked for it. */
export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

/** What a tool gave back for one call. */
export interface ToolResult {
  /** The call it answers. */
  call: ToolCall;
  content: string;
  /** The call could not be carried out; `content` says why. */
  failed: boolean;
}

/**
 * A step in which the model called tools, and what they gave back. `modelContent` is
 * the model's turn exactly as the service returned it, its reasoning included: it is
 * opaque to the engine and goes back word for word, as the service requires.
 */
export interface ToolStep {
  modelContent: readonly unknown[];
  results: readonly ToolResult[];
}

/** A tool step in the conversation: the model's turn, then a turn with the results. */
export interface ToolStepMessage {
  role: 'tools';
  step: ToolStep;
}

export type ModelMessage = TextMessage | ToolStepMessage;

/** The words a message carries: for a tool step, what the tools gave back. */
export function messageText(message: ModelMessage): string {
  if (message.role !== 'tools') return message.text;
  return message.step.results.map((result) => result.content).join('\n');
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
  tools?: ToolSet;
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
  tools,
}: ModelRequest): string {
  const asked = {
    model,
    effort,
    system: system.map((block) => block.text),
    messages: messages.map((message) =>
      message.role === 'tools' ? message : { role: message.role, text: message.text },
    ),
    format: format && z.toJSONSchema(format),
    tools: tools && {
      definitions: tools.definitions.map(({ name, description, input }) => ({
        name,
        description,
        input: z.toJSONSchema(input),
      })),
      callable: tools.callable,
    },
  };
  return createHash('sha256').update(JSON.stringify(asked)).digest('hex');
}
