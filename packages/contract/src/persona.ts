import type { LocalizedText } from './language.js';

/**
 * What a persona is.
 * - `historical`: a person from history, rebuilt from what they wrote.
 * - `character`: a character of a book, rebuilt from the book.
 */
export const PERSONA_KINDS = ['historical', 'character'] as const;
export type PersonaKind = (typeof PERSONA_KINDS)[number];

/** The modes of a conversation. */
export const CONVERSATION_MODES = ['observer', 'his_era', 'after_story'] as const;

/**
 * Where the voice speaks from.
 * - `observer`: today, as one who kept watching the world after his death.
 * - `his_era`: from within his own lifetime, knowing nothing later.
 * - `after_story`: a character of a book, in its own world after the story has ended.
 */
export type ConversationMode = (typeof CONVERSATION_MODES)[number];

/** The modes each kind of persona speaks in, the main one first. */
export const MODES_OF_KIND = {
  historical: ['observer', 'his_era'],
  character: ['after_story'],
} as const satisfies Readonly<Record<PersonaKind, readonly ConversationMode[]>>;

/** The modes a persona of one kind speaks in. */
export type ModeOfKind<K extends PersonaKind> = (typeof MODES_OF_KIND)[K][number];

/** Whether a persona of this kind speaks in the mode. */
export function speaksIn<K extends PersonaKind>(
  kind: K,
  mode: ConversationMode,
): mode is ModeOfKind<K> {
  const modes: readonly ConversationMode[] = MODES_OF_KIND[kind];
  return modes.includes(mode);
}

export const SOURCE_DEPTHS = ['rich', 'moderate', 'thin'] as const;

/** How much source material stands behind a voice. */
export type SourceDepth = (typeof SOURCE_DEPTHS)[number];

interface IdentityOfEveryKind {
  id: string;
  name: LocalizedText;
  /** What the person was, in a few words. */
  role: LocalizedText;
  /** Initials shown on the medallion. */
  monogram: LocalizedText;
  /** Sign-off placed under each reply; the dash before it is the client's to draw. */
  signature: LocalizedText;
}

export interface HistoricalIdentity extends IdentityOfEveryKind {
  kind: 'historical';
  /** Year of birth. */
  born: number;
  /** Year of death. */
  died: number;
  /** Places of birth and death, as shown beside the years. */
  places: LocalizedText;
}

/** The book a character comes from. */
export interface WorkIdentity {
  title: LocalizedText;
  author: LocalizedText;
  /** The year the book was first published. */
  year: number;
}

export interface CharacterIdentity extends IdentityOfEveryKind {
  kind: 'character';
  work: WorkIdentity;
}

export type PersonaIdentity = HistoricalIdentity | CharacterIdentity;

export interface ModeCard {
  mode: ConversationMode;
  /** First words of the voice when a conversation opens. */
  greeting: LocalizedText;
  /** Questions offered to the person before they write their own. */
  starters: LocalizedText[];
}

/** What a voice shows about itself once it has been built and checked. */
export interface PersonaCard {
  essence: LocalizedText;
  voice: LocalizedText;
  sources: LocalizedText;
  depth: SourceDepth;
  /** Short lines shown while a reply is being written. */
  waitingLines: LocalizedText[];
  /** The modes the voice speaks in, the main one first. */
  modes: ModeCard[];
}

/** A voice that is still being assembled or awaits its check. */
export type PreparingPersona = PersonaIdentity & { status: 'preparing' };

/** A voice that can be talked to. */
export type ReadyPersona = PersonaIdentity & { status: 'ready'; card: PersonaCard };

export type Persona = PreparingPersona | ReadyPersona;
