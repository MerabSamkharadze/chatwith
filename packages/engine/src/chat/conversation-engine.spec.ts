import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ModelDeclinedError } from '../model/model-error.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import {
  createTemporarySampleWorkspace,
  ELENE_SAYS,
  encodeChapterReply,
  encodeReply,
  messageTextAt,
  readReadySampleCharacter,
  readSamplePersona,
  SAMPLE_LETTER_ID,
  sampleReplies,
  ScriptedGateway,
  type ReplyScript,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { ConversationEngine, MAX_TOOL_STEPS, type TurnEvent } from './conversation-engine.js';
import type { ConversationRecord } from './conversation-record.js';

const REPLY = 'ჩემო კარგო, "ენა" ერის\nსულია.';

async function collect(events: AsyncIterable<TurnEvent>): Promise<TurnEvent[]> {
  const collected: TurnEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

function completedRecord(events: TurnEvent[]): ConversationRecord {
  const last = events.at(-1);
  if (last?.type !== 'completed') throw new Error(`The turn ended as ${last?.type}`);
  return last.record;
}

describe('ConversationEngine', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyPersonaSnapshot;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readSamplePersona(sample.workspace);
  });

  afterAll(() => sample.remove());

  it('opens a conversation with the greeting and the starters of its mode', () => {
    const { conversation } = new ConversationEngine(new ScriptedGateway(() => '')).open(
      persona,
      'his_era',
      'en',
    );
    expect(conversation.messages).toHaveLength(1);
    expect(conversation.messages[0]).toMatchObject({
      role: 'persona',
      text: 'Welcome. I am a sample voice, writing from my own time. Write to me about anything.',
      source: null,
      followUps: ['What year is it where you are?', 'What are you writing now?'],
    });
  });

  it('passes the reply on as it is written and completes with both messages', async () => {
    const gateway = new ScriptedGateway(
      () =>
        encodeReply({
          text: `  ${REPLY}\n`,
          sourceDocumentId: SAMPLE_LETTER_ID,
          sourceNote: 'შენიშვნა',
          followUps: ['ერთი', '  ', 'ორი', 'სამი', 'ოთხი'],
        }),
      { pieceLength: 5 },
    );
    const engine = new ConversationEngine(gateway);
    const opened = engine.open(persona, 'observer', 'ka');

    const events = await collect(engine.reply(persona, opened, 'გამარჯობა'));

    const written = events.flatMap((event) => (event.type === 'text' ? [event.delta] : []));
    expect(written.length).toBeGreaterThan(1);
    expect(written.join('').trim()).toBe(REPLY);
    const { conversation, traces } = completedRecord(events);
    expect(conversation.messages.map((message) => message.role)).toEqual([
      'persona',
      'user',
      'persona',
    ]);
    expect(conversation.messages[1]).toMatchObject({ role: 'user', text: 'გამარჯობა' });
    expect(conversation.messages[2]).toMatchObject({
      text: REPLY,
      source: {
        documentId: SAMPLE_LETTER_ID,
        title: 'პირველი წერილი',
        genre: 'letter',
        period: '1885',
        note: 'შენიშვნა',
      },
      followUps: ['ერთი', 'ორი', 'სამი'],
    });
    expect(traces).toHaveLength(1);
    expect(opened.conversation.messages).toHaveLength(1);
  });

  it('shows the model the setting after the first letter and its own earlier output', async () => {
    const gateway = new ScriptedGateway(() => encodeReply({ text: REPLY }));
    const engine = new ConversationEngine(gateway);
    const opened = engine.open(persona, 'observer', 'ka');
    const afterFirst = completedRecord(await collect(engine.reply(persona, opened, 'პირველი')));
    await collect(engine.reply(persona, afterFirst, 'მეორე'));

    const [first, second] = gateway.requests;
    expect(first?.messages.map((message) => message.role)).toEqual(['user', 'system']);
    expect(second?.messages.map((message) => message.role)).toEqual([
      'user',
      'system',
      'assistant',
      'user',
    ]);
    expect(second?.messages.slice(0, 2)).toEqual(first?.messages);
    expect(messageTextAt(second, 2)).toBe(encodeReply({ text: REPLY }));
    const setting = messageTextAt(first, 1);
    expect(setting).toContain(opened.conversation.messages[0]?.text);
    expect(setting).toContain("The reader's page is in Georgian.");
    expect(setting).toMatch(/Today is \d{1,2} \w+ \d{4}\./);
    expect(second?.system).toEqual(first?.system);
    expect(first?.cache).toEqual({ lifetime: '1h', conversation: true });
    expect(first?.tools).toBeUndefined();
  });

  it('does not tell a persona of the past what day it is', async () => {
    const gateway = new ScriptedGateway(() => encodeReply({ text: REPLY }));
    const engine = new ConversationEngine(gateway);
    await collect(engine.reply(persona, engine.open(persona, 'his_era', 'en'), 'Good day'));

    expect(messageTextAt(gateway.requests[0], 1)).not.toContain('Today is');
  });

  it('reports a refusal of the model and adds nothing to the conversation', async () => {
    const engine = new ConversationEngine(new ScriptedGateway(() => new ModelDeclinedError('no')));

    const events = await collect(
      engine.reply(persona, engine.open(persona, 'observer', 'ka'), '?'),
    );

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'failed', reason: 'declined' });
  });

  it('reports a reply in the wrong shape as incomplete', async () => {
    const engine = new ConversationEngine(new ScriptedGateway(() => '{"reply":"cut off'));

    const events = await collect(
      engine.reply(persona, engine.open(persona, 'observer', 'ka'), '?'),
    );

    expect(events.at(-1)).toMatchObject({ type: 'failed', reason: 'incomplete' });
  });

  it('ends without a word when the reader goes away', async () => {
    const gateway = new ScriptedGateway(() => encodeReply({ text: REPLY }), {
      pieceLength: 1,
      pieceDelayMs: 1,
    });
    const engine = new ConversationEngine(gateway);
    const leaving = new AbortController();

    const events: TurnEvent[] = [];
    const turn = engine.reply(persona, engine.open(persona, 'observer', 'ka'), '?', leaving.signal);
    for await (const event of turn) {
      events.push(event);
      leaving.abort();
    }

    expect(events.map((event) => event.type)).toEqual(['text']);
  });
});

describe('ConversationEngine with a character of a book', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyPersonaSnapshot;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readReadySampleCharacter(sample.workspace);
  });

  afterAll(() => sample.remove());

  /** Opens the third chapter, then answers from it. */
  const readingFirst: ReplyScript = (request) =>
    request.messages.at(-1)?.role === 'tools'
      ? encodeChapterReply({ text: REPLY, sourceChapterId: 'c03', sourceNote: 'შენიშვნა' })
      : { calls: [{ id: 'call-1', name: 'open_chapter', input: { chapter_id: 'c03' } }] };

  it('opens a chapter before it answers, and rests the reply on it', async () => {
    const gateway = new ScriptedGateway(readingFirst);
    const engine = new ConversationEngine(gateway);
    const opened = engine.open(persona, 'after_story', 'ka');

    const events = await collect(engine.reply(persona, opened, 'რატომ დაბრუნდით სოფელში?'));

    const { conversation, traces } = completedRecord(events);
    expect(conversation.messages[2]).toMatchObject({
      text: REPLY,
      source: { chapterId: 'c03', title: 'მესამე თავი', note: 'შენიშვნა' },
    });
    const [asked, answered] = gateway.requests;
    expect(asked?.tools?.definitions.map((tool) => tool.name)).toEqual([
      'open_chapter',
      'find_in_book',
    ]);
    expect(messageTextAt(asked, 1)).not.toContain('Today is');
    expect(answered?.messages.slice(0, -1)).toEqual(asked?.messages);
    expect(answered?.system).toEqual(asked?.system);
    const [step] = traces[0]?.toolSteps ?? [];
    expect(step?.results[0]).toMatchObject({
      call: { id: 'call-1', name: 'open_chapter', input: { chapter_id: 'c03' } },
      failed: false,
    });
    expect(step?.results[0]?.content).toContain(ELENE_SAYS);
  });

  it('shows the model its tool steps again in later turns, so the conversation only grows', async () => {
    const gateway = new ScriptedGateway(readingFirst);
    const engine = new ConversationEngine(gateway);
    const opened = engine.open(persona, 'after_story', 'en');
    const afterFirst = completedRecord(await collect(engine.reply(persona, opened, 'First')));

    await collect(engine.reply(persona, afterFirst, 'Second'));

    const [, firstAnswered, secondAsked] = gateway.requests;
    const earlier = firstAnswered?.messages ?? [];
    expect(secondAsked?.messages.slice(0, earlier.length)).toEqual(earlier);
    expect(secondAsked?.messages.map((message) => message.role)).toEqual([
      'user',
      'system',
      'tools',
      'assistant',
      'user',
    ]);
  });

  it('answers in the demonstration after reading a chapter of the sample book', async () => {
    const engine = new ConversationEngine(new ScriptedGateway(sampleReplies));

    const events = await collect(
      engine.reply(persona, engine.open(persona, 'after_story', 'en'), 'Hello'),
    );

    const { conversation, traces } = completedRecord(events);
    expect(conversation.messages[2]?.source).toMatchObject({ chapterId: 'c03' });
    expect(traces[0]?.toolSteps).toHaveLength(1);
  });

  it('makes the model answer once it has used the tools as often as it may', async () => {
    const gateway = new ScriptedGateway((request) =>
      request.tools?.callable
        ? {
            calls: [
              {
                id: `call-${request.messages.length}`,
                name: 'find_in_book',
                input: { phrase: 'ელენე' },
              },
            ],
          }
        : encodeChapterReply({ text: REPLY }),
    );
    const engine = new ConversationEngine(gateway);

    const events = await collect(
      engine.reply(persona, engine.open(persona, 'after_story', 'ka'), '?'),
    );

    expect(gateway.requests).toHaveLength(MAX_TOOL_STEPS + 1);
    expect(gateway.requests.at(-1)?.tools?.callable).toBe(false);
    const { conversation, traces } = completedRecord(events);
    expect(conversation.messages[2]).toMatchObject({ text: REPLY, source: null });
    expect(traces[0]?.toolSteps).toHaveLength(MAX_TOOL_STEPS);
  });
});
