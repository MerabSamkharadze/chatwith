import { setTimeout as pause } from 'node:timers/promises';
import { ModelError } from '../model/model-error.js';
import type {
  BatchItem,
  BatchOutcome,
  BatchProgress,
  ModelGateway,
  ModelReply,
  ModelStreamEvent,
} from '../model/model-gateway.js';
import { messageText, type ModelRequest, type ToolCall } from '../model/model-request.js';

/** A scripted turn in which the model calls tools instead of answering. */
export interface ScriptedToolUse {
  calls: ToolCall[];
}

/**
 * What the scripted model does with a request: the text it replies with, the
 * tools it calls, or the failure it ends in.
 */
export type ReplyScript = (request: ModelRequest) => string | ScriptedToolUse | ModelError;

export interface ScriptedGatewayOptions {
  /** Characters per piece of streamed text. */
  pieceLength?: number;
  /** Pause before each piece, in milliseconds, for watching a reply arrive. */
  pieceDelayMs?: number;
}

const DEFAULT_PIECE_LENGTH = 12;

/**
 * A stand-in for the language model that replies from a script. It spends
 * nothing and needs no credentials; tests and the demonstration server use it.
 */
export class ScriptedGateway implements ModelGateway {
  /** Every request received, in order. */
  readonly requests: ModelRequest[] = [];
  readonly #batches = new Map<string, readonly BatchItem[]>();
  readonly #pieceLength: number;
  readonly #pieceDelayMs: number;

  constructor(
    private readonly script: ReplyScript,
    options: ScriptedGatewayOptions = {},
  ) {
    this.#pieceLength = options.pieceLength ?? DEFAULT_PIECE_LENGTH;
    this.#pieceDelayMs = options.pieceDelayMs ?? 0;
  }

  async *stream(request: ModelRequest, signal?: AbortSignal): AsyncGenerator<ModelStreamEvent> {
    const scripted = this.#run(request);
    if (typeof scripted !== 'string') {
      yield { type: 'reply', reply: toolUseReply(scripted) };
      return;
    }
    for (let start = 0; start < scripted.length; start += this.#pieceLength) {
      signal?.throwIfAborted();
      if (this.#pieceDelayMs > 0) await pause(this.#pieceDelayMs, undefined, { signal });
      yield { type: 'text', delta: scripted.slice(start, start + this.#pieceLength) };
    }
    yield { type: 'reply', reply: { text: scripted, usage: [] } };
  }

  /** Counts characters: the script has no tokens. */
  async countInputTokens(request: ModelRequest): Promise<number> {
    const texts = [
      ...request.system.map((block) => block.text),
      ...request.messages.map(messageText),
    ];
    return texts.reduce((total, text) => total + text.length, 0);
  }

  async submitBatch(items: readonly BatchItem[]): Promise<string> {
    const batchId = `scripted-batch-${this.#batches.size + 1}`;
    this.#batches.set(batchId, items);
    return batchId;
  }

  async batchProgress(batchId: string): Promise<BatchProgress> {
    return { ended: true, processing: 0, succeeded: this.#batch(batchId).length, failed: 0 };
  }

  async *batchResults(batchId: string): AsyncGenerator<BatchOutcome> {
    for (const { id, request } of this.#batch(batchId)) {
      try {
        const scripted = this.#run(request);
        if (typeof scripted !== 'string') throw new Error('A batch request cannot call tools');
        yield { id, reply: { text: scripted, usage: [] } };
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        yield { id, error };
      }
    }
  }

  #run(request: ModelRequest): string | ScriptedToolUse {
    this.requests.push(request);
    const scripted = this.script(request);
    if (scripted instanceof ModelError) throw scripted;
    return scripted;
  }

  #batch(batchId: string): readonly BatchItem[] {
    const items = this.#batches.get(batchId);
    if (!items) throw new Error(`Unknown batch: ${batchId}`);
    return items;
  }
}

/** The model's turn holds its calls the way the service returns them. */
function toolUseReply({ calls }: ScriptedToolUse): ModelReply {
  return {
    text: '',
    usage: [],
    toolUse: { modelContent: calls.map((call) => ({ type: 'tool_use', ...call })), calls },
  };
}
