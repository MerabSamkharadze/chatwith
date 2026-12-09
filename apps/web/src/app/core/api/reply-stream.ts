import { CHAT_FAILURE_REASONS, type ChatStreamEvent } from '@marginalia/contract';

const LINE_BREAK = '\n';
const CUT_OFF: ChatStreamEvent = { type: 'failed', reason: 'incomplete' };

/**
 * Turns the bytes of a reply stream, one JSON event per line, into its events.
 *
 * The run it yields always closes with `completed` or `failed`: a stream that stops before its
 * closing event, or carries a line that is not an event, ends as `incomplete`. Whatever follows
 * the closing event is left unread.
 */
export async function* readReplyStream(
  chunks: AsyncIterable<Uint8Array>,
): AsyncGenerator<ChatStreamEvent> {
  for await (const line of linesOf(chunks)) {
    if (line.trim() === '') {
      continue;
    }
    const event = parseEvent(line);
    if (event === null) {
      break;
    }
    yield event;
    if (event.type !== 'text') {
      return;
    }
  }
  yield CUT_OFF;
}

/** Splits a byte stream into lines of text; a character or a line may arrive in pieces. */
async function* linesOf(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let unfinished = '';
  for await (const chunk of chunks) {
    const lines = (unfinished + decoder.decode(chunk, { stream: true })).split(LINE_BREAK);
    unfinished = lines.pop() ?? '';
    yield* lines;
  }
  yield unfinished + decoder.decode();
}

function parseEvent(line: string): ChatStreamEvent | null {
  try {
    const value: unknown = JSON.parse(line);
    return isReplyEvent(value) ? value : null;
  } catch {
    return null;
  }
}

/** Checks an event as far as the client depends on its shape; the rest is the API's promise. */
function isReplyEvent(value: unknown): value is ChatStreamEvent {
  if (typeof value !== 'object' || value === null || !('type' in value)) {
    return false;
  }
  switch (value.type) {
    case 'text':
      return 'delta' in value && typeof value.delta === 'string';
    case 'completed':
      return 'userMessage' in value && 'personaMessage' in value;
    case 'failed':
      return 'reason' in value && CHAT_FAILURE_REASONS.some((reason) => reason === value.reason);
    default:
      return false;
  }
}
