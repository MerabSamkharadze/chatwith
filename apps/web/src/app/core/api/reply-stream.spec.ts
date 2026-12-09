import type { ChatStreamEvent } from '@marginalia/contract';

import { personaMessage, userMessage } from '../../../testing/conversation-fixtures';
import { readReplyStream } from './reply-stream';

const GREETING = 'გამარჯობა';
const COMPLETED: ChatStreamEvent = {
  type: 'completed',
  userMessage: userMessage('u1', 'კითხვა'),
  personaMessage: personaMessage('p1', GREETING),
};
const CUT_OFF: ChatStreamEvent = { type: 'failed', reason: 'incomplete' };

function bytesOf(...events: ChatStreamEvent[]): Uint8Array {
  return new TextEncoder().encode(events.map((event) => `${JSON.stringify(event)}\n`).join(''));
}

/** Cuts the bytes in two at `index`, the way a network delivers them in pieces. */
function cutAt(bytes: Uint8Array, index: number): Uint8Array[] {
  return [bytes.slice(0, index), bytes.slice(index)];
}

async function eventsOf(chunks: Uint8Array[]): Promise<ChatStreamEvent[]> {
  async function* delivered(): AsyncGenerator<Uint8Array> {
    yield* chunks;
  }
  const events: ChatStreamEvent[] = [];
  for await (const event of readReplyStream(delivered())) {
    events.push(event);
  }
  return events;
}

describe('readReplyStream', () => {
  const text: ChatStreamEvent = { type: 'text', delta: GREETING };

  it('reads one event per line', async () => {
    expect(await eventsOf([bytesOf(text, COMPLETED)])).toEqual([text, COMPLETED]);
  });

  it('keeps a Georgian character whole when its bytes arrive in two chunks', async () => {
    const bytes = bytesOf(text, COMPLETED);
    const insideFirstGeorgianLetter = bytes.findIndex((byte) => byte > 0x7f) + 1;

    expect(await eventsOf(cutAt(bytes, insideFirstGeorgianLetter))).toEqual([text, COMPLETED]);
  });

  it('joins a line that arrives in two chunks', async () => {
    const bytes = bytesOf(text, COMPLETED);
    const insideFirstLine = bytes.indexOf('\n'.charCodeAt(0)) - 1;

    expect(await eventsOf(cutAt(bytes, insideFirstLine))).toEqual([text, COMPLETED]);
  });

  it('reads a closing event that is not followed by a line break', async () => {
    const bytes = bytesOf(text, COMPLETED);

    expect(await eventsOf([bytes.slice(0, -1)])).toEqual([text, COMPLETED]);
  });

  it('ends as incomplete when the stream stops without a closing event', async () => {
    expect(await eventsOf([bytesOf(text)])).toEqual([text, CUT_OFF]);
  });

  it('ends as incomplete when the stream stops in the middle of a line', async () => {
    const bytes = bytesOf(text, COMPLETED);

    expect(await eventsOf([bytes.slice(0, -2)])).toEqual([text, CUT_OFF]);
  });

  it('ends as incomplete at a line that is not an event', async () => {
    const noise = new TextEncoder().encode('<html>502 Bad Gateway</html>\n');

    expect(await eventsOf([bytesOf(text), noise, bytesOf(COMPLETED)])).toEqual([text, CUT_OFF]);
  });

  it('passes a failed event on and reads nothing after it', async () => {
    const failed: ChatStreamEvent = { type: 'failed', reason: 'not_configured' };

    expect(await eventsOf([bytesOf(failed, text, COMPLETED)])).toEqual([failed]);
  });
});
