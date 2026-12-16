import { randomUUID } from 'node:crypto';
import type {
  ChatFailureReason,
  ChatMessage,
  Conversation,
  ConversationMode,
  Language,
  PersonaMessage,
  UserMessage,
} from '@marginalia/contract';
import {
  ModelDeclinedError,
  ModelError,
  ModelNotConfiguredError,
  ModelOutputIncompleteError,
} from '../model/model-error.js';
import { requireReply, type ModelGateway, type ModelReply } from '../model/model-gateway.js';
import type { ModelMessage, ModelRequest, ToolStep } from '../model/model-request.js';
import {
  MODEL_SETTINGS,
  READER_CONVERSATION,
  type ConversationUse,
} from '../model/model-settings.js';
import { modeCardOf } from '../persona/persona-build.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import type { Pronoun } from '../persona/pronouns.js';
import { buildConversationContext } from '../prompt/conversation-context.js';
import { buildSystemPrompt } from '../prompt/system-prompt.js';
import { bookToolsOf, type BookTools } from './book-tools.js';
import type { ConversationRecord } from './conversation-record.js';
import { JsonStringFieldReader } from './json-string-field-reader.js';
import { REPLY_FIELD, replyShapeOf } from './reply-format.js';

/** How many times the model may call tools for one reply; after that it has to answer. */
export const MAX_TOOL_STEPS = 4;

/** What happens while the persona answers one letter. */
export type TurnEvent =
  /** The next piece of the reply, as it is written. */
  | { type: 'text'; delta: string }
  /** The reply is whole; `record` is the conversation with this exchange added. */
  | {
      type: 'completed';
      record: ConversationRecord;
      userMessage: UserMessage;
      personaMessage: PersonaMessage;
    }
  /** No reply; the conversation is as it was before the letter. */
  | { type: 'failed'; reason: ChatFailureReason; error: ModelError };

type TextEvent = Extract<TurnEvent, { type: 'text' }>;

/** A reply of the model, and the tools it used before it answered. */
interface Answer {
  reply: ModelReply;
  toolSteps: ToolStep[];
}

/** Holds a conversation between a reader and a persona. It keeps nothing itself. */
export class ConversationEngine {
  constructor(
    private readonly gateway: ModelGateway,
    private readonly use: ConversationUse = READER_CONVERSATION,
  ) {}

  /** Starts a conversation; the persona's greeting is its first message. */
  open(
    persona: ReadyPersonaSnapshot,
    mode: ConversationMode,
    language: Language,
  ): ConversationRecord {
    const createdAt = new Date().toISOString();
    const card = modeCardOf(persona.build.card, mode);
    const greeting: PersonaMessage = {
      id: randomUUID(),
      role: 'persona',
      text: card.greeting[language],
      createdAt,
      source: null,
      followUps: card.starters.map((starter) => starter[language]),
    };
    return {
      conversation: {
        id: randomUUID(),
        personaId: persona.definition.id,
        mode,
        language,
        createdAt,
        messages: [greeting],
      },
      traces: [],
    };
  }

  /**
   * Answers the reader's next letter. The last event is `completed` or
   * `failed`; when the signal aborts, the turn ends without either.
   */
  async *reply(
    persona: ReadyPersonaSnapshot,
    record: ConversationRecord,
    text: string,
    signal?: AbortSignal,
  ): AsyncGenerator<TurnEvent> {
    const userMessage: UserMessage = {
      id: randomUUID(),
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    const shape = replyShapeOf(persona);
    const request = { ...this.#request(persona, record, userMessage), format: shape.format };
    const tools = bookToolsOf(persona);
    try {
      const { reply, toolSteps } = yield* this.#answer(request, tools, signal);
      const personaMessage: PersonaMessage = {
        id: randomUUID(),
        role: 'persona',
        createdAt: new Date().toISOString(),
        ...shape.read(reply),
      };
      const { conversation, traces } = record;
      yield {
        type: 'completed',
        userMessage,
        personaMessage,
        record: {
          conversation: {
            ...conversation,
            messages: [...conversation.messages, userMessage, personaMessage],
          },
          traces: [
            ...traces,
            {
              messageId: personaMessage.id,
              buildId: persona.build.manifest.id,
              ...(toolSteps.length > 0 && { toolSteps }),
              modelOutput: reply.text,
            },
          ],
        },
      };
    } catch (error) {
      if (signal?.aborted) return;
      if (!(error instanceof ModelError)) throw error;
      yield { type: 'failed', reason: failureReason(error), error };
    }
  }

  #request(
    persona: ReadyPersonaSnapshot,
    record: ConversationRecord,
    next: UserMessage,
  ): ModelRequest {
    return {
      purpose: this.use.purpose,
      ...MODEL_SETTINGS.chat,
      system: buildSystemPrompt(persona, record.conversation.mode),
      messages: toModelMessages(persona.definition.pronoun, record, next),
      cache: { lifetime: this.use.cacheLifetime, conversation: true },
    };
  }

  /**
   * Asks until the model answers, carrying out the tools it calls on the way.
   * Each step goes back to the model as it was, so the conversation only grows.
   */
  async *#answer(
    request: ModelRequest,
    tools: BookTools | null,
    signal: AbortSignal | undefined,
  ): AsyncGenerator<TextEvent, Answer> {
    const toolSteps: ToolStep[] = [];
    for (;;) {
      const asked: ModelRequest = tools
        ? {
            ...request,
            messages: [...request.messages, ...toolSteps.map(toolMessage)],
            tools: { definitions: tools.definitions, callable: toolSteps.length < MAX_TOOL_STEPS },
          }
        : request;
      const reply = yield* this.#stream(asked, signal);
      if (!reply.toolUse) return { reply, toolSteps };
      if (!asked.tools?.callable || !tools) {
        throw new ModelOutputIncompleteError('The model called a tool it was not offered');
      }
      toolSteps.push({
        modelContent: reply.toolUse.modelContent,
        results: reply.toolUse.calls.map((call) => tools.run(call)),
      });
    }
  }

  /** Passes on the words of the reply as they are written; gives the finished reply. */
  async *#stream(
    request: ModelRequest,
    signal: AbortSignal | undefined,
  ): AsyncGenerator<TextEvent, ModelReply> {
    const reader = new JsonStringFieldReader(REPLY_FIELD);
    let reply: ModelReply | undefined;
    for await (const event of this.gateway.stream(request, signal)) {
      if (event.type === 'reply') {
        reply = event.reply;
      } else {
        const delta = reader.push(event.delta);
        if (delta.length > 0) yield { type: 'text', delta };
      }
    }
    return requireReply(reply);
  }
}

/** The persona's greeting, the first message of every conversation, which the reader sees first. */
export function greetingOf({ id, messages }: Conversation): ChatMessage {
  const [greeting] = messages;
  if (!greeting) throw new Error(`Conversation ${id} has no greeting`);
  return greeting;
}

function toolMessage(step: ToolStep): ModelMessage {
  return { role: 'tools', step };
}

/**
 * The conversation as the model reads it. The greeting is not a turn of the
 * model, so it travels in the conversation context, which follows the reader's
 * first letter; the persona's replies are shown as the model wrote them, after
 * the tools it used for each.
 */
function toModelMessages(
  pronoun: Pronoun,
  record: ConversationRecord,
  next: UserMessage,
): ModelMessage[] {
  const { conversation, traces } = record;
  const context = buildConversationContext({
    mode: conversation.mode,
    pronoun,
    language: conversation.language,
    openedAt: new Date(conversation.createdAt),
    greeting: greetingOf(conversation).text,
  });
  const exchanged = conversation.messages.slice(1);
  const traceOf = new Map(traces.map((trace) => [trace.messageId, trace]));
  const [first, ...later] = [...exchanged, next].flatMap((message): ModelMessage[] => {
    if (message.role === 'user') return [{ role: 'user', text: message.text }];
    const trace = traceOf.get(message.id);
    if (trace === undefined) throw new Error(`Message ${message.id} has no trace`);
    const toolSteps = trace.toolSteps ?? [];
    return [...toolSteps.map(toolMessage), { role: 'assistant', text: trace.modelOutput }];
  });
  if (!first) throw new Error(`Conversation ${conversation.id} has no letter to answer`);
  return [first, { role: 'system', text: context }, ...later];
}

function failureReason(error: ModelError): ChatFailureReason {
  if (error instanceof ModelNotConfiguredError) return 'not_configured';
  if (error instanceof ModelDeclinedError) return 'declined';
  if (error instanceof ModelOutputIncompleteError) return 'incomplete';
  return 'unavailable';
}
