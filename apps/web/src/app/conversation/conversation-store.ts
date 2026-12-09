import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  MAX_USER_MESSAGE_LENGTH,
  type ChatFailureReason,
  type Conversation,
  type Persona,
  type PersonaMessage,
  type ReadyPersona,
  type UserMessage,
} from '@marginalia/contract';
import { Subscription, forkJoin } from 'rxjs';

import { ConversationsApi } from '../core/api/conversations-api';
import { LOADING, MISSING, type LoadState, loadFailure } from '../core/api/load-state';
import { PersonasApi } from '../core/api/personas-api';

/** A conversation together with the persona it is held with. */
export interface ConversationSession {
  persona: ReadyPersona;
  conversation: Conversation;
}

/** The question in flight and what has come back for it so far. */
export type Exchange =
  | { status: 'waiting'; question: string }
  | { status: 'streaming'; question: string; draft: string }
  | { status: 'failed'; question: string; reason: ChatFailureReason };

/** State of the conversation screen: the conversation itself and the exchange in flight. */
@Injectable()
export class ConversationStore {
  private readonly personas = inject(PersonasApi);
  private readonly conversations = inject(ConversationsApi);

  private readonly sessionState = signal<LoadState<ConversationSession>>(LOADING);
  private readonly exchangeState = signal<Exchange | null>(null);
  private loading = Subscription.EMPTY;
  private leaving = new AbortController();

  readonly session = this.sessionState.asReadonly();
  readonly exchange = this.exchangeState.asReadonly();

  /** True from the moment a question is sent until its reply is complete or has failed. */
  readonly replying = computed(() => {
    const exchange = this.exchangeState();
    return exchange !== null && exchange.status !== 'failed';
  });

  /** Questions the latest reply suggests; none while a question is in flight. */
  readonly followUps = computed(() => {
    const session = this.sessionState();
    if (session.status !== 'loaded' || this.exchangeState() !== null) {
      return [];
    }
    const latest = session.value.conversation.messages.at(-1);
    return latest?.role === 'persona' ? latest.followUps : [];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.leave());
  }

  /**
   * Loads a conversation and its persona in place of whatever was open before, then sends
   * `firstQuestion` if there is one.
   */
  open(personaId: string, conversationId: string, firstQuestion: string | null = null): void {
    this.leave();
    this.leaving = new AbortController();
    this.exchangeState.set(null);
    this.sessionState.set(LOADING);
    this.loading = forkJoin({
      persona: this.personas.find(personaId),
      conversation: this.conversations.find(conversationId),
    }).subscribe({
      next: ({ persona, conversation }) => {
        this.sessionState.set(sessionOf(persona, conversation));
        if (firstQuestion !== null) {
          void this.send(firstQuestion);
        }
      },
      error: (error: unknown) => this.sessionState.set(loadFailure(error)),
    });
  }

  /** Sends a question and follows its reply to the end. */
  async send(text: string): Promise<void> {
    const session = this.sessionState();
    const question = text.trim();
    if (session.status !== 'loaded' || this.replying() || !fitsOneMessage(question)) {
      return;
    }

    const leaving = this.leaving.signal;
    const { conversation } = session.value;
    let draft = '';
    this.exchangeState.set({ status: 'waiting', question });
    for await (const event of this.conversations.reply(
      conversation.id,
      { text: question },
      leaving,
    )) {
      if (leaving.aborted) {
        return;
      }
      switch (event.type) {
        case 'text':
          draft += event.delta;
          this.exchangeState.set({ status: 'streaming', question, draft });
          break;
        case 'completed':
          this.sessionState.set({
            status: 'loaded',
            value: { ...session.value, conversation: extended(conversation, event) },
          });
          this.exchangeState.set(null);
          break;
        case 'failed':
          this.exchangeState.set({ status: 'failed', question, reason: event.reason });
          break;
      }
    }
  }

  /** Sends the question of the failed exchange again. */
  async resend(): Promise<void> {
    const exchange = this.exchangeState();
    if (exchange?.status === 'failed') {
      await this.send(exchange.question);
    }
  }

  /** Stops the requests of the conversation that is open. */
  private leave(): void {
    this.loading.unsubscribe();
    this.leaving.abort();
  }
}

/** A conversation counts only together with the ready persona it was held with. */
function sessionOf(persona: Persona, conversation: Conversation): LoadState<ConversationSession> {
  return persona.status === 'ready' && conversation.personaId === persona.id
    ? { status: 'loaded', value: { persona, conversation } }
    : MISSING;
}

function fitsOneMessage(question: string): boolean {
  return question.length > 0 && question.length <= MAX_USER_MESSAGE_LENGTH;
}

/** The conversation with a completed exchange added at its end. */
function extended(
  conversation: Conversation,
  exchange: { userMessage: UserMessage; personaMessage: PersonaMessage },
): Conversation {
  return {
    ...conversation,
    messages: [...conversation.messages, exchange.userMessage, exchange.personaMessage],
  };
}
