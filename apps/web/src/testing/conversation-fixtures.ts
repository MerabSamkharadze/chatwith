/** Values the unit tests are built on. Nothing here is part of the application. */
import type { Conversation, PersonaMessage, ReadyPersona, UserMessage } from '@marginalia/contract';

const WRITTEN_AT = '2026-01-01T00:00:00.000Z';

export function userMessage(id: string, text: string): UserMessage {
  return { id, role: 'user', text, createdAt: WRITTEN_AT };
}

export function personaMessage(id: string, text: string, followUps: string[] = []): PersonaMessage {
  return { id, role: 'persona', text, createdAt: WRITTEN_AT, source: null, followUps };
}

export function readyPersona(id: string): ReadyPersona {
  return {
    kind: 'historical',
    id,
    status: 'ready',
    name: { ka: 'ილია ჭავჭავაძე', en: 'Ilia Chavchavadze' },
    born: 1837,
    died: 1907,
    places: { ka: 'ყვარელი — წიწამური', en: 'Kvareli — Tsitsamuri' },
    role: { ka: 'მწერალი', en: 'writer' },
    monogram: { ka: 'ი', en: 'I' },
    signature: { ka: '— ი. ჭ.', en: '— I. Ch.' },
    card: {
      essence: { ka: 'მწერალი და რეფორმატორი.', en: 'Writer and reformer.' },
      voice: { ka: 'ირონიული', en: 'Ironic' },
      sources: { ka: 'პროზა', en: 'Prose' },
      depth: 'rich',
      waitingLines: [{ ka: 'სიტყვას არჩევს…', en: 'Choosing the word…' }],
      modes: [
        {
          mode: 'observer',
          greeting: { ka: 'გამარჯობა.', en: 'Good day.' },
          starters: [{ ka: 'რას ფიქრობთ?', en: 'What do you think?' }],
        },
      ],
    },
  };
}

/** A conversation that holds only the persona's greeting. */
export function openedConversation(id: string, personaId: string): Conversation {
  return {
    id,
    personaId,
    mode: 'observer',
    language: 'ka',
    createdAt: WRITTEN_AT,
    messages: [personaMessage('greeting', 'გამარჯობა.', ['რას ფიქრობთ?'])],
  };
}
