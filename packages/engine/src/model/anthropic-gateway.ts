import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { transformJSONSchema } from '@anthropic-ai/sdk/lib/transform-json-schema';
import { z } from 'zod';
import {
  ModelDeclinedError,
  ModelError,
  ModelNotConfiguredError,
  ModelOutputIncompleteError,
  ModelUnavailableError,
} from './model-error.js';
import type {
  BatchItem,
  BatchOutcome,
  BatchProgress,
  ModelGateway,
  ModelReply,
  ModelStreamEvent,
  ToolUse,
} from './model-gateway.js';
import type { ModelMessage, ModelRequest, ToolDefinition, ToolSet } from './model-request.js';
import type { TokenUsage } from './token-usage.js';
import type { UsageRecorder } from './usage-ledger.js';

type Message = Anthropic.Beta.Messages.BetaMessage;
type MessageBody = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type AssistantContent = Anthropic.Beta.Messages.BetaAssistantMessageParam['content'];
type Tool = Anthropic.Beta.Messages.BetaTool;
type Usage = Anthropic.Beta.Messages.BetaUsage;
type UsageIteration = NonNullable<Usage['iterations']>[number];
type ModelRunIteration = Extract<UsageIteration, { type: 'message' | 'fallback_message' }>;

/**
 * Opt-in that lets the service answer on a substitute model when the requested
 * one declines for policy reasons. The batch interface does not accept it.
 */
const FALLBACK_OPT_IN = {
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: 'default',
} satisfies Partial<MessageBody>;

/** Talks to Claude through the Anthropic API and records what every call costs. */
export class AnthropicGateway implements ModelGateway {
  #client: Anthropic | undefined;

  constructor(private readonly usage: UsageRecorder) {}

  async *stream(request: ModelRequest, signal?: AbortSignal): AsyncGenerator<ModelStreamEvent> {
    try {
      const stream = this.#api().beta.messages.stream(
        { ...toBody(request), ...FALLBACK_OPT_IN },
        { signal },
      );
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield { type: 'text', delta: event.delta.text };
        }
      }
      const message = await stream.finalMessage();
      yield { type: 'reply', reply: await this.#toReply(message, request.purpose, false) };
    } catch (error) {
      throw toModelError(error);
    }
  }

  async countInputTokens(request: ModelRequest): Promise<number> {
    try {
      const { model, system, messages, output_config, tools } = toBody(request);
      const count = await this.#api().beta.messages.countTokens({
        model,
        system,
        messages,
        output_config,
        tools,
      });
      return count.input_tokens;
    } catch (error) {
      throw toModelError(error);
    }
  }

  async submitBatch(items: readonly BatchItem[]): Promise<string> {
    try {
      const batch = await this.#api().beta.messages.batches.create({
        requests: items.map((item) => ({ custom_id: item.id, params: toBody(item.request) })),
      });
      return batch.id;
    } catch (error) {
      throw toModelError(error);
    }
  }

  async batchProgress(batchId: string): Promise<BatchProgress> {
    try {
      const batch = await this.#api().beta.messages.batches.retrieve(batchId);
      const counts = batch.request_counts;
      return {
        ended: batch.processing_status === 'ended',
        processing: counts.processing,
        succeeded: counts.succeeded,
        failed: counts.errored + counts.canceled + counts.expired,
      };
    } catch (error) {
      throw toModelError(error);
    }
  }

  async *batchResults(batchId: string, purpose: string): AsyncGenerator<BatchOutcome> {
    try {
      for await (const entry of await this.#api().beta.messages.batches.results(batchId)) {
        yield await this.#toBatchOutcome(entry.custom_id, entry.result, purpose);
      }
    } catch (error) {
      throw toModelError(error);
    }
  }

  async #toBatchOutcome(
    id: string,
    result: Anthropic.Beta.Messages.BetaMessageBatchResult,
    purpose: string,
  ): Promise<BatchOutcome> {
    if (result.type !== 'succeeded') {
      return { id, error: new ModelUnavailableError(`The batch request ended as ${result.type}`) };
    }
    try {
      return { id, reply: await this.#toReply(result.message, purpose, true) };
    } catch (error) {
      if (error instanceof ModelError) return { id, error };
      throw error;
    }
  }

  /** Records what a message cost, then turns it into a reply or the failure it stands for. */
  async #toReply(message: Message, purpose: string, batch: boolean): Promise<ModelReply> {
    const usage = modelRuns(message);
    await this.usage.record(purpose, usage, batch);
    if (message.stop_reason === 'refusal') {
      throw new ModelDeclinedError(
        message.stop_details?.explanation ?? 'The model declined to answer',
      );
    }
    if (message.stop_reason === 'tool_use') {
      return { text: replyText(message), usage, toolUse: toolUseOf(message) };
    }
    if (message.stop_reason !== 'end_turn') {
      throw new ModelOutputIncompleteError(`The reply stopped early: ${message.stop_reason}`);
    }
    return { text: replyText(message), usage };
  }

  /** The client is created on first use, so that missing credentials fail the call, not the start. */
  #api(): Anthropic {
    return (this.#client ??= new Anthropic());
  }
}

function toBody(request: ModelRequest): MessageBody {
  const stored = request.cache && { type: 'ephemeral' as const, ttl: request.cache.lifetime };
  return {
    model: request.model,
    max_tokens: request.maxTokens,
    system: request.system.map((block) => ({
      type: 'text' as const,
      text: block.text,
      ...(block.endsCachedPrefix && stored && { cache_control: stored }),
    })),
    messages: request.messages.flatMap(toMessageParams),
    output_config: {
      effort: request.effort,
      ...(request.format && { format: jsonFormat(request.format) }),
    },
    ...(request.tools && toolsOf(request.tools)),
    ...(request.cache?.conversation && stored && { cache_control: stored }),
  };
}

/** A tool step becomes the model's turn, as it came, and a turn with the results. */
function toMessageParams(message: ModelMessage): MessageParam[] {
  if (message.role !== 'tools') return [{ role: message.role, content: message.text }];
  const { modelContent, results } = message.step;
  return [
    { role: 'assistant', content: modelContent as AssistantContent },
    {
      role: 'user',
      content: results.map((result) => ({
        type: 'tool_result' as const,
        tool_use_id: result.call.id,
        content: result.content,
        ...(result.failed && { is_error: true }),
      })),
    },
  ];
}

function toolsOf({ definitions, callable }: ToolSet) {
  return {
    tools: definitions.map(toTool),
    tool_choice: { type: callable ? ('auto' as const) : ('none' as const) },
  };
}

/** A tool whose arguments the service keeps to its shape. */
function toTool({ name, description, input }: ToolDefinition): Tool {
  return {
    name,
    description,
    input_schema: { type: 'object', ...transformJSONSchema(z.toJSONSchema(input)) },
    strict: true,
  };
}

function toolUseOf(message: Message): ToolUse {
  return {
    modelContent: message.content,
    calls: message.content
      .filter((block) => block.type === 'tool_use')
      .map(({ id, name, input }) => ({ id, name, input })),
  };
}

/** The wire form of a reply shape, without the SDK's own parser: replies are read by the engine. */
function jsonFormat(format: NonNullable<ModelRequest['format']>) {
  const { type, schema } = betaZodOutputFormat(format);
  return { type, schema };
}

/**
 * The text of a message. After a substitute model takes over in mid-reply the
 * text continues in a new block, so the blocks are read as one text.
 */
function replyText(message: Message): string {
  return message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
}

/** What each model run behind a message was billed for. */
function modelRuns(message: Message): TokenUsage[] {
  const runs = (message.usage.iterations ?? []).filter(
    (iteration): iteration is ModelRunIteration =>
      iteration.type === 'message' || iteration.type === 'fallback_message',
  );
  if (runs.length === 0) return [toTokenUsage(message.usage, message.model)];
  return runs.map((run) => toTokenUsage(run, run.model ?? message.model));
}

function toTokenUsage(usage: Usage | ModelRunIteration, model: string): TokenUsage {
  return {
    model,
    inputTokens: usage.input_tokens,
    cacheWriteTokens: {
      '5m': usage.cache_creation?.ephemeral_5m_input_tokens ?? 0,
      '1h': usage.cache_creation?.ephemeral_1h_input_tokens ?? 0,
    },
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    outputTokens: usage.output_tokens,
  };
}

/** Turns a failure of the SDK into the engine's own; anything else passes through. */
function toModelError(error: unknown): unknown {
  if (error instanceof Anthropic.APIUserAbortError) return error;
  if (
    error instanceof Anthropic.CredentialsError ||
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new ModelNotConfiguredError(error.message, { cause: error });
  }
  if (error instanceof Anthropic.AnthropicError) {
    return new ModelUnavailableError(error.message, { cause: error });
  }
  return error;
}
