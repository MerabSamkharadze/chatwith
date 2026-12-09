import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ModelDeclinedError } from '../model/model-error.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import {
  createTemporarySampleWorkspace,
  encodeReply,
  readSamplePersona,
  SAMPLE_LETTER_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { ConversationEngine, type TurnEvent } from './conversation-engine.js';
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
    expect(second?.messages[2]?.text).toBe(encodeReply({ text: REPLY }));
    const setting = first?.messages[1]?.text;
    expect(setting).toContain(opened.conversation.messages[0]?.text);
    expect(setting).toContain("The reader's page is in Georgian.");
    expect(setting).toMatch(/Today is \d{1,2} \w+ \d{4}\./);
    expect(second?.system).toEqual(first?.system);
    expect(first?.cache).toEqual({ lifetime: '1h', conversation: true });
  });

  it('does not tell a persona of the past what day it is', async () => {
    const gateway = new ScriptedGateway(() => encodeReply({ text: REPLY }));
    const engine = new ConversationEngine(gateway);
    await collect(engine.reply(persona, engine.open(persona, 'his_era', 'en'), 'Good day'));

    expect(gateway.requests[0]?.messages[1]?.text).not.toContain('Today is');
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
