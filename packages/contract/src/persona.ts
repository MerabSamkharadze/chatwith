import type { LocalizedText } from './language.js';

/** The modes of a conversation, the main one first. */
export const CONVERSATION_MODES = ['observer', 'his_era'] as const;

/**
 * Where the voice speaks from.
 * - `observer`: today, as one who kept watching the world after his death.
 * - `his_era`: from within his own lifetime, knowing nothing later.
 */
export type ConversationMode = (typeof CONVERSATION_MODES)[number];

export const SOURCE_DEPTHS = ['rich', 'moderate', 'thin'] as const;

/** How much source material stands behind a voice. */
export type SourceDepth = (typeof SOURCE_DEPTHS)[number];

export interface PersonaIdentity {
  id: string;
  name: LocalizedText;
  /** Year of birth. */
  born: number;
  /** Year of death. */
  died: number;
  /** Places of birth and death, as shown beside the years. */
  places: LocalizedText;
  /** What the person was, in a few words. */
  role: LocalizedText;
  /** Initials shown on the medallion. */
  monogram: LocalizedText;
  /** Sign-off placed under each reply; the dash before it is the client's to draw. */
  signature: LocalizedText;
}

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
  modes: ModeCard[];
}

/** A voice that is still being assembled or awaits its check. */
export interface PreparingPersona extends PersonaIdentity {
  status: 'preparing';
}

/** A voice that can be talked to. */
export interface ReadyPersona extends PersonaIdentity {
  status: 'ready';
  card: PersonaCard;
}

export type Persona = PreparingPersona | ReadyPersona;
