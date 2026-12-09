import { TestBed } from '@angular/core/testing';
import {
  MAX_USER_MESSAGE_LENGTH,
  type ChatMessage,
  type ChatStreamEvent,
  type Conversation,
} from '@marginalia/contract';
import { of } from 'rxjs';

import {
  openedConversation,
  personaMessage,
  readyPersona,
  userMessage,
} from '../../testing/conversation-fixtures';
import { ConversationsApi } from '../core/api/conversations-api';
import { PersonasApi } from '../core/api/personas-api';
import { ConversationStore, type Exchange } from './conversation-store';

const PERSONA = readyPersona('ilia');
const QUESTION = 'რას ფიქრობთ დღევანდელ პრესაზე?';
const ASKED = userMessage('u1', QUESTION);
const ANSWERED = personaMessage('p1', 'პრესა ერის სარკეა.', ['და მკითხველი?']);
const REPLY: ChatStreamEvent[] = [
  { type: 'text', delta: 'პრესა ' },
  { type: 'text', delta: 'ერის სარკეა.' },
  { type: 'completed', userMessage: ASKED, personaMessage: ANSWERED },
];

describe('ConversationStore', () => {
  let store: ConversationStore;
  let conversation: Conversation;
  /** Events of the replies still to come, one list per question. */
  let replies: ChatStreamEvent[][];
  /** Texts the store has sent, in order. */
  let sent: string[];
  /** The stop signal the store gave with each question. */
  let leaving: AbortSignal[];
  /** Runs before each event reaches the store, when it has taken in the one before. */
  let beforeEvent: () => void;

  async function* written(events: ChatStreamEvent[]): AsyncGenerator<ChatStreamEvent> {
    for (const event of events) {
      beforeEvent();
      yield event;
    }
  }

  function transcript(): ChatMessage[] {
    const session = store.session();
    return session.status === 'loaded' ? session.value.conversation.messages : [];
  }

  beforeEach(() => {
    conversation = openedConversation('c1', PERSONA.id);
    replies = [];
    sent = [];
    leaving = [];
    beforeEvent = () => undefined;

    const personas: Pick<PersonasApi, 'find'> = { find: () => of(PERSONA) };
    const conversations: Pick<ConversationsApi, 'find' | 'reply'> = {
      find: () => of(conversation),
      reply: (_conversationId, request, signal) => {
        sent.push(request.text);
        leaving.push(signal);
        return written(replies.shift() ?? []);
      },
    };
    TestBed.configureTestingModule({
      providers: [
        ConversationStore,
        { provide: PersonasApi, useValue: personas },
        { provide: ConversationsApi, useValue: conversations },
      ],
    });
    store = TestBed.inject(ConversationStore);
    store.open(PERSONA.id, conversation.id);
  });

  it('shows the question waiting, then the reply as it is written, then the finished exchange', async () => {
    const shown: (Exchange | null)[] = [];
    beforeEvent = () => shown.push(store.exchange());
    replies = [REPLY];

    await store.send(`  ${QUESTION}\n`);

    expect(sent).toEqual([QUESTION]);
    expect(shown).toEqual([
      { status: 'waiting', question: QUESTION },
      { status: 'streaming', question: QUESTION, draft: 'პრესა ' },
      { status: 'streaming', question: QUESTION, draft: 'პრესა ერის სარკეა.' },
    ]);
    expect(store.exchange()).toBeNull();
    expect(store.replying()).toBe(false);
    expect(transcript()).toEqual([...conversation.messages, ASKED, ANSWERED]);
    expect(store.followUps()).toEqual(ANSWERED.followUps);
  });

  it('keeps a failed question and sends it again when asked to', async () => {
    replies = [
      [
        { type: 'text', delta: 'პრესა ' },
        { type: 'failed', reason: 'unavailable' },
      ],
      REPLY,
    ];

    await store.send(QUESTION);

    expect(store.exchange()).toEqual({
      status: 'failed',
      question: QUESTION,
      reason: 'unavailable',
    });
    expect(store.replying()).toBe(false);
    expect(transcript()).toEqual(conversation.messages);

    await store.resend();

    expect(sent).toEqual([QUESTION, QUESTION]);
    expect(store.exchange()).toBeNull();
    expect(transcript()).toEqual([...conversation.messages, ASKED, ANSWERED]);
  });

  it('takes no other question and offers no follow-ups while a reply is being written', async () => {
    const offered: string[][] = [];
    beforeEvent = () => {
      offered.push(store.followUps());
      void store.send('სხვა კითხვა');
    };
    replies = [REPLY];

    await store.send(QUESTION);

    expect(sent).toEqual([QUESTION]);
    expect(offered).toEqual([[], [], []]);
  });

  it('sends nothing when there is nothing to send', async () => {
    await store.send(' \n ');
    await store.send('ა'.repeat(MAX_USER_MESSAGE_LENGTH + 1));
    await store.resend();

    expect(sent).toEqual([]);
    expect(store.exchange()).toBeNull();
  });

  it('sends the first question as soon as the conversation is open', () => {
    store.open(PERSONA.id, conversation.id, QUESTION);

    expect(sent).toEqual([QUESTION]);
    expect(store.exchange()).toEqual({ status: 'waiting', question: QUESTION });
  });

  it('counts a conversation held with another persona as missing', () => {
    conversation = openedConversation('c2', 'akaki');

    store.open(PERSONA.id, conversation.id);

    expect(store.session()).toEqual({ status: 'missing' });
  });

  it('stops the reply when the screen is left', async () => {
    beforeEvent = () => TestBed.resetTestingModule();
    replies = [REPLY];

    await store.send(QUESTION);

    expect(leaving.map((signal) => signal.aborted)).toEqual([true]);
    expect(store.exchange()).toEqual({ status: 'waiting', question: QUESTION });
  });

  it('drops the reply in flight when another conversation is opened', async () => {
    beforeEvent = () => store.open(PERSONA.id, conversation.id);
    replies = [REPLY];

    await store.send(QUESTION);

    expect(leaving.map((signal) => signal.aborted)).toEqual([true]);
    expect(store.exchange()).toBeNull();
    expect(transcript()).toEqual(conversation.messages);
  });
});
