import { z } from 'zod';
import { ModelOutputIncompleteError, type ModelError } from './model-error.js';
import type { ModelRequest, ToolCall } from './model-request.js';
import type { TokenUsage } from './token-usage.js';

/** The model stopped to call tools; it answers once it has their results. */
export interface ToolUse {
  /** The model's turn as the service returned it; see `ToolStep`. */
  modelContent: readonly unknown[];
  calls: readonly ToolCall[];
}

/** A finished reply of the model. */
export interface ModelReply {
  text: string;
  /** One entry per model run that was billed for this reply. */
  usage: TokenUsage[];
  /** Present when the model called tools instead of answering. */
  toolUse?: ToolUse;
}

export type ModelStreamEvent =
  | { type: 'text'; delta: string }
  /** Always the last event of a stream that did not fail. */
  | { type: 'reply'; reply: ModelReply };

/** One request of a batch. */
export interface BatchItem {
  /** Letters, digits, `-` and `_` only; at most 64 characters; unique within the batch. */
  id: string;
  request: ModelRequest;
}

export interface BatchProgress {
  ended: boolean;
  processing: number;
  succeeded: number;
  failed: number;
}

export type BatchOutcome = { id: string; reply: ModelReply } | { id: string; error: ModelError };

/**
 * The only way the engine talks to a language model. Every call that fails
 * throws a `ModelError`; an aborted call throws whatever the abort signal carries.
 */
export interface ModelGateway {
  /** Asks for a reply and passes its text on as it is written. */
  stream(request: ModelRequest, signal?: AbortSignal): AsyncIterable<ModelStreamEvent>;
  /** Size of a request's input in tokens; costs nothing. */
  countInputTokens(request: ModelRequest): Promise<number>;
  /** Queues requests for cheaper processing that finishes within a day; gives the batch id. */
  submitBatch(items: readonly BatchItem[]): Promise<string>;
  batchProgress(batchId: string): Promise<BatchProgress>;
  /** Replies of an ended batch. Records their cost, so collect a batch once. */
  batchResults(batchId: string, purpose: string): AsyncIterable<BatchOutcome>;
}

/** Asks for a reply and waits for all of it. */
export async function complete(
  gateway: ModelGateway,
  request: ModelRequest,
  signal?: AbortSignal,
): Promise<ModelReply> {
  let reply: ModelReply | undefined;
  for await (const event of gateway.stream(request, signal)) {
    if (event.type === 'reply') reply = event.reply;
  }
  return requireReply(reply);
}

/** The reply a stream ended with; a stream that ends without one has failed. */
export function requireReply(reply: ModelReply | undefined): ModelReply {
  if (!reply) throw new ModelOutputIncompleteError('The model stream ended without a reply');
  return reply;
}

/** Reads a reply that was asked to be a JSON document of the given shape. */
export function readStructured<T>(reply: ModelReply, format: z.ZodType<T>): T {
  let document: unknown;
  try {
    document = JSON.parse(reply.text);
  } catch (cause) {
    throw new ModelOutputIncompleteError('The reply is not a JSON document', { cause });
  }
  const parsed = format.safeParse(document);
  if (!parsed.success) {
    throw new ModelOutputIncompleteError(
      `The reply does not have the requested shape: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
