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
import {
  readStructured,
  requireReply,
  type ModelGateway,
  type ModelReply,
} from '../model/model-gateway.js';
import type { ModelMessage, ModelRequest } from '../model/model-request.js';
import {
  MODEL_SETTINGS,
  READER_CONVERSATION,
  type ConversationUse,
} from '../model/model-settings.js';
import { modeCardOf } from '../persona/persona-build.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { buildConversationContext } from '../prompt/conversation-context.js';
import { buildSystemPrompt } from '../prompt/system-prompt.js';
import type { ConversationRecord } from './conversation-record.js';
import { JsonStringFieldReader } from './json-string-field-reader.js';
import { REPLY_FIELD, replyFormat, toReplyContent } from './reply-format.js';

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
    const format = replyFormat(persona.corpus);
    const request = { ...this.#request(persona, record, userMessage), format };
    const reader = new JsonStringFieldReader(REPLY_FIELD);
    try {
      let reply: ModelReply | undefined;
      for await (const event of this.gateway.stream(request, signal)) {
        if (event.type === 'reply') {
          reply = event.reply;
        } else {
          const delta = reader.push(event.delta);
          if (delta.length > 0) yield { type: 'text', delta };
        }
      }
      const finished = requireReply(reply);
      const personaMessage: PersonaMessage = {
        id: randomUUID(),
        role: 'persona',
        createdAt: new Date().toISOString(),
        ...toReplyContent(readStructured(finished, format), persona.corpus),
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
              modelOutput: finished.text,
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
      messages: toModelMessages(record, next),
      cache: { lifetime: this.use.cacheLifetime, conversation: true },
    };
  }
}

/** The persona's greeting, the first message of every conversation, which the reader sees first. */
export function greetingOf({ id, messages }: Conversation): ChatMessage {
  const [greeting] = messages;
  if (!greeting) throw new Error(`Conversation ${id} has no greeting`);
  return greeting;
}

/**
 * The conversation as the model reads it. The greeting is not a turn of the
 * model, so it travels in the conversation context, which follows the reader's
 * first letter; the persona's replies are shown as the model wrote them.
 */
function toModelMessages(record: ConversationRecord, next: UserMessage): ModelMessage[] {
  const { conversation, traces } = record;
  const context = buildConversationContext({
    mode: conversation.mode,
    language: conversation.language,
    openedAt: new Date(conversation.createdAt),
    greeting: greetingOf(conversation).text,
  });
  const exchanged = conversation.messages.slice(1);
  const outputs = new Map(traces.map((trace) => [trace.messageId, trace.modelOutput]));
  const [first, ...later] = [...exchanged, next].map((message): ModelMessage => {
    if (message.role === 'user') return { role: 'user', text: message.text };
    const modelOutput = outputs.get(message.id);
    if (modelOutput === undefined) throw new Error(`Message ${message.id} has no trace`);
    return { role: 'assistant', text: modelOutput };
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
