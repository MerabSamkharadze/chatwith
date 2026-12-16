import type { Language } from './language.js';
import type { ConversationMode } from './persona.js';

/** Longest message a person may send, in characters. */
export const MAX_USER_MESSAGE_LENGTH = 2000;

/** What a client sends to open a conversation. */
export interface CreateConversationRequest {
  personaId: string;
  mode: ConversationMode;
  language: Language;
}

/** What a client sends as the person's next message. */
export interface SendMessageRequest {
  /** Not empty, and at most `MAX_USER_MESSAGE_LENGTH` characters. */
  text: string;
}

export const SOURCE_GENRES = [
  'poem',
  'long_poem',
  'story',
  'journalism',
  'letter',
  'speech',
  'memoir',
  'study',
] as const;

/** Kind of text a source document is. */
export type SourceGenre = (typeof SOURCE_GENRES)[number];

/** A writing of a person from history that a reply rests on. */
export interface WritingSource {
  documentId: string;
  title: string;
  genre: SourceGenre;
  /** Year or span of years the work belongs to. */
  period: string;
  /** One sentence on how the reply relates to the work. */
  note: string;
}

/** A chapter of the book that a character's reply rests on. */
export interface ChapterSource {
  chapterId: string;
  /** The title of the chapter, as the book gives it. */
  title: string;
  /** One sentence on how the reply relates to the chapter. */
  note: string;
}

/**
 * What a reply rests on, shown beside it. The two are told apart by their id,
 * so that sources stored before chapters existed read as they were written.
 */
export type ReplySource = WritingSource | ChapterSource;

export function isChapterSource(source: ReplySource): source is ChapterSource {
  return 'chapterId' in source;
}

export interface UserMessage {
  id: string;
  role: 'user';
  text: string;
  createdAt: string;
}

export interface PersonaMessage {
  id: string;
  role: 'persona';
  text: string;
  createdAt: string;
  /** `null` when the reply rests on character and manner alone. */
  source: ReplySource | null;
  /** Questions the person might ask next. */
  followUps: string[];
}

export type ChatMessage = UserMessage | PersonaMessage;

export interface Conversation {
  id: string;
  personaId: string;
  mode: ConversationMode;
  language: Language;
  createdAt: string;
  messages: ChatMessage[];
}

/** What a client asks for to list conversations. */
export interface ListConversationsQuery {
  personaId: string;
}

/** A conversation as a list shows it. Only conversations the person has written in are listed. */
export interface ConversationSummary {
  id: string;
  personaId: string;
  mode: ConversationMode;
  language: Language;
  /** The person's first message. */
  firstMessage: string;
  /** How many messages the person has sent. */
  messageCount: number;
  /** When the last message of the conversation was written. */
  lastMessageAt: string;
}

export const CHAT_FAILURE_REASONS = [
  /** The model declined to answer. */
  'declined',
  /** The reply was cut off before it was complete. */
  'incomplete',
  /** The server has no credentials for the model. */
  'not_configured',
  /** The model could not be reached or refused the request. */
  'unavailable',
] as const;
export type ChatFailureReason = (typeof CHAT_FAILURE_REASONS)[number];

/**
 * One line of the reply stream. A stream is a run of `text` events closed by
 * exactly one `completed` or `failed` event.
 */
export type ChatStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'completed'; userMessage: UserMessage; personaMessage: PersonaMessage }
  | { type: 'failed'; reason: ChatFailureReason };
