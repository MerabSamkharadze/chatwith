import { Test } from '@nestjs/testing';
import {
  type ChatStreamEvent,
  type Conversation,
  type ConversationSummary,
  MAX_USER_MESSAGE_LENGTH,
  type Persona,
} from '@marginalia/contract';
import { ModelDeclinedError } from '@marginalia/engine';
import {
  createTemporarySampleWorkspace,
  encodeChapterReply,
  encodeReply,
  type ReplyScript,
  SAMPLE_CHARACTER_ID,
  SAMPLE_LETTER_ID,
  SAMPLE_PERSONA_ID,
  type SampleWorkspaceOptions,
  ScriptedGateway,
  type ScriptedGatewayOptions,
} from '@marginalia/engine/sample';
import { AppModule } from '../src/app.module.js';
import { API_PREFIX, configureApp } from '../src/app.setup.js';

const REPLY = 'ეს პასუხია: "ენა" ერის\nსულია.';
const UNKNOWN_CONVERSATION = '00000000-0000-4000-8000-000000000000';
/** A model slow enough for a reply to be still in progress when the next request arrives. */
const SLOW_MODEL: ScriptedGatewayOptions = { pieceLength: 4, pieceDelayMs: 5 };
/** Longest wait for the API to notice that a reader has left, in milliseconds. */
const READER_LEFT_TIMEOUT_MS = 5000;

const answering: ReplyScript = () =>
  encodeReply({
    text: REPLY,
    sourceDocumentId: SAMPLE_LETTER_ID,
    sourceNote: 'შენიშვნა',
    followUps: ['შემდეგი კითხვა'],
  });

interface RunningApi {
  /** Sets what the model does from now on. */
  script(next: ReplyScript): void;
  get(path: string): Promise<Response>;
  post(path: string, body: unknown, signal?: AbortSignal): Promise<Response>;
  delete(path: string): Promise<Response>;
  openConversation(): Promise<Conversation>;
  /** Sends a letter and waits until the reply to it is kept. */
  write(conversationId: string, text: string): Promise<void>;
  close(): Promise<void>;
}

async function startApi(
  model: ScriptedGatewayOptions = {},
  sampleOptions?: SampleWorkspaceOptions,
): Promise<RunningApi> {
  const sample = await createTemporarySampleWorkspace(sampleOptions);
  let script = answering;
  const gateway = new ScriptedGateway((request) => script(request), model);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot({ workspace: sample.workspace, gateway })],
  }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.listen(0);
  const base = `${await app.getUrl()}/${API_PREFIX}`;

  const post = (path: string, body: unknown, signal?: AbortSignal) =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  return {
    script: (next) => {
      script = next;
    },
    get: (path) => fetch(base + path),
    post,
    delete: (path) => fetch(base + path, { method: 'DELETE' }),
    openConversation: async () => {
      const response = await post('/conversations', {
        personaId: SAMPLE_PERSONA_ID,
        mode: 'observer',
        language: 'ka',
      });
      return (await response.json()) as Conversation;
    },
    write: async (conversationId, text) => {
      const response = await post(`/conversations/${conversationId}/messages`, { text });
      expect((await readEvents(response)).at(-1)).toMatchObject({ type: 'completed' });
    },
    close: async () => {
      await app.close();
      await sample.remove();
    },
  };
}

async function readEvents(response: Response): Promise<ChatStreamEvent[]> {
  const lines = (await response.text()).split('\n').filter((line) => line.length > 0);
  return lines.map((line) => JSON.parse(line) as ChatStreamEvent);
}

describe('API', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi({ pieceLength: 8 });
  });

  afterAll(() => api.close());

  beforeEach(() => api.script(answering));

  describe('personas', () => {
    it('lists the personas with their cards', async () => {
      const response = await api.get('/personas');

      expect(response.status).toBe(200);
      const personas = (await response.json()) as Persona[];
      expect(personas.map(({ id }) => id)).toEqual([SAMPLE_CHARACTER_ID, SAMPLE_PERSONA_ID]);
      expect(personas[0]).toMatchObject({
        kind: 'character',
        status: 'ready',
        work: { title: { en: 'A Sample Book' }, year: 1900 },
        card: { modes: [{ mode: 'after_story' }] },
      });
      expect(personas[1]).toMatchObject({
        kind: 'historical',
        status: 'ready',
        name: { ka: 'სანიმუშო ხმა', en: 'A Sample Voice' },
        card: { depth: 'thin' },
      });
    });

    it('gives one persona, and 404 for an unknown one', async () => {
      const known = await api.get(`/personas/${SAMPLE_PERSONA_ID}`);
      const unknown = await api.get('/personas/nobody');

      expect(known.status).toBe(200);
      expect(await known.json()).toMatchObject({ id: SAMPLE_PERSONA_ID });
      expect(unknown.status).toBe(404);
    });
  });

  describe('conversations', () => {
    it('opens a conversation with the greeting and the starters', async () => {
      const response = await api.post('/conversations', {
        personaId: SAMPLE_PERSONA_ID,
        mode: 'his_era',
        language: 'en',
      });

      expect(response.status).toBe(201);
      const conversation = (await response.json()) as Conversation;
      expect(conversation).toMatchObject({
        personaId: SAMPLE_PERSONA_ID,
        mode: 'his_era',
        language: 'en',
      });
      expect(conversation.messages).toHaveLength(1);
      expect(conversation.messages[0]).toMatchObject({
        role: 'persona',
        source: null,
        followUps: ['What year is it where you are?', 'What are you writing now?'],
      });
    });

    it('rejects a request it cannot read, and an unknown persona', async () => {
      const malformed = await api.post('/conversations', {
        personaId: SAMPLE_PERSONA_ID,
        mode: 'tomorrow',
        language: 'ka',
      });
      const unknown = await api.post('/conversations', {
        personaId: 'nobody',
        mode: 'observer',
        language: 'ka',
      });

      expect(malformed.status).toBe(400);
      expect(unknown.status).toBe(404);
    });

    it('rejects a mode the persona does not speak in', async () => {
      const afterStory = await api.post('/conversations', {
        personaId: SAMPLE_PERSONA_ID,
        mode: 'after_story',
        language: 'ka',
      });
      const observer = await api.post('/conversations', {
        personaId: SAMPLE_CHARACTER_ID,
        mode: 'observer',
        language: 'ka',
      });

      expect(afterStory.status).toBe(400);
      expect(observer.status).toBe(400);
    });

    it('lets a character read the book before answering, and shows the chapter it rests on', async () => {
      api.script((request) =>
        request.messages.at(-1)?.role === 'tools'
          ? encodeChapterReply({ text: REPLY, sourceChapterId: 'c03', sourceNote: 'შენიშვნა' })
          : { calls: [{ id: 'call-1', name: 'open_chapter', input: { chapter_id: 'c03' } }] },
      );
      const opened = await api.post('/conversations', {
        personaId: SAMPLE_CHARACTER_ID,
        mode: 'after_story',
        language: 'ka',
      });
      const { id } = (await opened.json()) as Conversation;

      const events = await readEvents(
        await api.post(`/conversations/${id}/messages`, { text: '?' }),
      );

      expect(events.at(-1)).toMatchObject({
        type: 'completed',
        personaMessage: {
          text: REPLY,
          source: { chapterId: 'c03', title: 'მესამე თავი', note: 'შენიშვნა' },
        },
      });
    });

    it('gives a conversation back as it was stored', async () => {
      const opened = await api.openConversation();

      const response = await api.get(`/conversations/${opened.id}`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(opened);
    });

    it('answers 404 for an unknown conversation and 400 for a malformed id', async () => {
      expect((await api.get(`/conversations/${UNKNOWN_CONVERSATION}`)).status).toBe(404);
      expect((await api.get('/conversations/not-an-id')).status).toBe(400);
    });
  });

  describe('letters', () => {
    it('streams the reply as events and keeps the exchange', async () => {
      const { id } = await api.openConversation();

      const response = await api.post(`/conversations/${id}/messages`, { text: '  გამარჯობა ' });

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('application/x-ndjson');
      const events = await readEvents(response);
      const written = events.flatMap((event) => (event.type === 'text' ? [event.delta] : []));
      expect(written.length).toBeGreaterThan(1);
      expect(written.join('')).toBe(REPLY);
      expect(events.at(-1)).toMatchObject({
        type: 'completed',
        userMessage: { role: 'user', text: 'გამარჯობა' },
        personaMessage: {
          role: 'persona',
          text: REPLY,
          source: { documentId: SAMPLE_LETTER_ID, title: 'პირველი წერილი', note: 'შენიშვნა' },
          followUps: ['შემდეგი კითხვა'],
        },
      });
      const stored = (await (await api.get(`/conversations/${id}`)).json()) as Conversation;
      expect(stored.messages.map((message) => message.role)).toEqual([
        'persona',
        'user',
        'persona',
      ]);
    });

    it('rejects an empty and an overlong letter', async () => {
      const { id } = await api.openConversation();

      const empty = await api.post(`/conversations/${id}/messages`, { text: '   ' });
      const overlong = await api.post(`/conversations/${id}/messages`, {
        text: 'ა'.repeat(MAX_USER_MESSAGE_LENGTH + 1),
      });

      expect(empty.status).toBe(400);
      expect(overlong.status).toBe(400);
    });

    it('answers 404 for a letter to an unknown conversation', async () => {
      const response = await api.post(`/conversations/${UNKNOWN_CONVERSATION}/messages`, {
        text: 'გამარჯობა',
      });

      expect(response.status).toBe(404);
    });

    it('reports a failure of the model as an event and keeps the conversation as it was', async () => {
      const opened = await api.openConversation();
      api.script(() => new ModelDeclinedError('declined in the test'));

      const response = await api.post(`/conversations/${opened.id}/messages`, { text: 'კითხვა' });

      expect(response.status).toBe(200);
      expect(await readEvents(response)).toEqual([{ type: 'failed', reason: 'declined' }]);
      const stored = await (await api.get(`/conversations/${opened.id}`)).json();
      expect(stored).toEqual(opened);
    });
  });
});

describe('API listing conversations', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi();
  });

  afterAll(() => api.close());

  it('lists the conversations written in, the latest first', async () => {
    const earlier = await api.openConversation();
    const later = await api.openConversation();
    // A conversation nobody has written in is left out.
    await api.openConversation();
    await api.write(earlier.id, 'პირველი');
    await api.write(later.id, 'მეორე');
    await api.write(earlier.id, 'მესამე');

    const response = await api.get(`/conversations?personaId=${SAMPLE_PERSONA_ID}`);

    expect(response.status).toBe(200);
    const summaries = (await response.json()) as ConversationSummary[];
    expect(summaries.map((summary) => summary.id)).toEqual([earlier.id, later.id]);
    const stored = (await (await api.get(`/conversations/${earlier.id}`)).json()) as Conversation;
    expect(summaries[0]).toEqual({
      id: earlier.id,
      personaId: SAMPLE_PERSONA_ID,
      mode: 'observer',
      language: 'ka',
      firstMessage: 'პირველი',
      messageCount: 2,
      lastMessageAt: stored.messages.at(-1)?.createdAt,
    });
  });

  it('answers 400 without a persona, and an empty list for a persona with no conversations', async () => {
    const unnamed = await api.get('/conversations');
    const unknown = await api.get('/conversations?personaId=nobody');

    expect(unnamed.status).toBe(400);
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual([]);
  });
});

describe('API deleting conversations', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi();
  });

  afterAll(() => api.close());

  it('deletes a conversation for good: it leaves the list, and its address answers 404', async () => {
    const kept = await api.openConversation();
    const deleted = await api.openConversation();
    await api.write(kept.id, 'დარჩება');
    await api.write(deleted.id, 'წაიშლება');

    const response = await api.delete(`/conversations/${deleted.id}`);

    expect(response.status).toBe(204);
    expect((await api.get(`/conversations/${deleted.id}`)).status).toBe(404);
    const listed = await api.get(`/conversations?personaId=${SAMPLE_PERSONA_ID}`);
    const ids = ((await listed.json()) as ConversationSummary[]).map((summary) => summary.id);
    expect(ids).toEqual([kept.id]);
  });

  it('answers 404 for a conversation it does not hold and 400 for a malformed id', async () => {
    const { id } = await api.openConversation();
    await api.delete(`/conversations/${id}`);

    expect((await api.delete(`/conversations/${id}`)).status).toBe(404);
    expect((await api.delete('/conversations/not-an-id')).status).toBe(400);
  });
});

describe('API while a reply is being written', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi(SLOW_MODEL);
  });

  afterAll(() => api.close());

  it('refuses a second letter to the same conversation', async () => {
    const { id } = await api.openConversation();

    const first = api.post(`/conversations/${id}/messages`, { text: 'პირველი' });
    const firstResponse = await first;
    const second = await api.post(`/conversations/${id}/messages`, { text: 'მეორე' });

    expect(second.status).toBe(409);
    expect((await readEvents(firstResponse)).at(-1)).toMatchObject({ type: 'completed' });
  });

  it('does not delete a conversation while a reply is being written in it', async () => {
    const { id } = await api.openConversation();
    const writing = await api.post(`/conversations/${id}/messages`, { text: 'პირველი' });

    const deleting = await api.delete(`/conversations/${id}`);

    expect(deleting.status).toBe(409);
    expect((await readEvents(writing)).at(-1)).toMatchObject({ type: 'completed' });
    const stored = (await (await api.get(`/conversations/${id}`)).json()) as Conversation;
    expect(stored.messages).toHaveLength(3);
  });

  it('drops the exchange when the reader leaves, and lets them write again', async () => {
    const opened = await api.openConversation();
    const leaving = new AbortController();
    const response = await api.post(
      `/conversations/${opened.id}/messages`,
      { text: 'პირველი' },
      leaving.signal,
    );
    await response.body?.getReader().read();

    leaving.abort();

    await vi.waitFor(
      async () => {
        const retry = await api.post(`/conversations/${opened.id}/messages`, { text: 'მეორე' });
        expect(retry.status).toBe(200);
        expect((await readEvents(retry)).at(-1)).toMatchObject({ type: 'completed' });
      },
      { timeout: READER_LEFT_TIMEOUT_MS },
    );
    const stored = (await (await api.get(`/conversations/${opened.id}`)).json()) as Conversation;
    expect(stored.messages).toHaveLength(3);
    expect(stored.messages[1]).toMatchObject({ role: 'user', text: 'მეორე' });
  });
});

describe('API over a persona that is still being prepared', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi({}, { ready: false });
  });

  afterAll(() => api.close());

  it('lists the personas without a card', async () => {
    const personas = (await (await api.get('/personas')).json()) as Persona[];

    expect(personas).toEqual([
      expect.objectContaining({ id: SAMPLE_CHARACTER_ID, status: 'preparing' }),
      expect.objectContaining({ id: SAMPLE_PERSONA_ID, status: 'preparing' }),
    ]);
    expect(personas.every((persona) => !('card' in persona))).toBe(true);
  });

  it('does not open a conversation with it', async () => {
    const response = await api.post('/conversations', {
      personaId: SAMPLE_PERSONA_ID,
      mode: 'observer',
      language: 'ka',
    });

    expect(response.status).toBe(409);
  });
});
