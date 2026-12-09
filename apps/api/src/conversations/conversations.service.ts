import { ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type {
  ChatStreamEvent,
  Conversation,
  ConversationSummary,
  CreateConversationRequest,
} from '@marginalia/contract';
import {
  ConversationEngine,
  type ConversationRecord,
  isReady,
  PersonaLibrary,
  type ReadyPersonaSnapshot,
} from '@marginalia/engine';
import { CONVERSATION_STORE, type ConversationStore } from './conversation-store.js';
import { eventStream } from './event-stream.js';

@Injectable()
export class ConversationsService {
  readonly #logger = new Logger(ConversationsService.name);
  /** Conversations whose persona is writing a reply at the moment. */
  readonly #replying = new Set<string>();

  constructor(
    private readonly personas: PersonaLibrary,
    private readonly engine: ConversationEngine,
    @Inject(CONVERSATION_STORE) private readonly store: ConversationStore,
  ) {}

  async open(request: CreateConversationRequest): Promise<Conversation> {
    const persona = await this.#readyPersona(request.personaId);
    const record = this.engine.open(persona, request.mode, request.language);
    await this.store.save(record);
    return record.conversation;
  }

  async get(conversationId: string): Promise<Conversation> {
    return (await this.#record(conversationId)).conversation;
  }

  /** The conversations with a persona that the person has written in, the latest first. */
  async list(personaId: string): Promise<ConversationSummary[]> {
    const records = await this.store.list(personaId);
    return records
      .flatMap((record) => summaryOf(record.conversation) ?? [])
      .toSorted((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
  }

  /**
   * Has the persona answer a letter. The reply arrives as events; the exchange
   * is kept only once the reply is whole, and dropped if the reader leaves.
   */
  async reply(conversationId: string, text: string): Promise<ReadableStream<ChatStreamEvent>> {
    const record = await this.#record(conversationId);
    const persona = await this.#readyPersona(record.conversation.personaId);
    if (this.#replying.has(conversationId)) {
      throw new ConflictException('A reply to this conversation is already being written');
    }
    this.#replying.add(conversationId);
    return eventStream(
      (signal) => this.#turn(persona, record, text, signal),
      () => this.#replying.delete(conversationId),
    );
  }

  async *#turn(
    persona: ReadyPersonaSnapshot,
    record: ConversationRecord,
    text: string,
    signal: AbortSignal,
  ): AsyncGenerator<ChatStreamEvent> {
    for await (const event of this.engine.reply(persona, record, text, signal)) {
      switch (event.type) {
        case 'text':
          yield event;
          break;
        case 'completed':
          await this.store.save(event.record);
          yield {
            type: 'completed',
            userMessage: event.userMessage,
            personaMessage: event.personaMessage,
          };
          break;
        case 'failed':
          this.#logger.error(`No reply in conversation ${record.conversation.id}`, event.error);
          yield { type: 'failed', reason: event.reason };
          break;
      }
    }
  }

  async #record(conversationId: string): Promise<ConversationRecord> {
    const record = await this.store.find(conversationId);
    if (!record) throw new NotFoundException(`Unknown conversation: ${conversationId}`);
    return record;
  }

  async #readyPersona(personaId: string): Promise<ReadyPersonaSnapshot> {
    const persona = await this.personas.find(personaId);
    if (!persona) throw new NotFoundException(`Unknown persona: ${personaId}`);
    if (!isReady(persona)) throw new ConflictException(`${personaId} is still being prepared`);
    return persona;
  }
}

/** How a conversation is listed; `null` while the person has not written in it. */
function summaryOf(conversation: Conversation): ConversationSummary | null {
  const { id, personaId, mode, language, messages } = conversation;
  const sent = messages.filter((message) => message.role === 'user');
  const [first] = sent;
  if (first === undefined) return null;
  return {
    id,
    personaId,
    mode,
    language,
    firstMessage: first.text,
    messageCount: sent.length,
    lastMessageAt: (messages.at(-1) ?? first).createdAt,
  };
}
