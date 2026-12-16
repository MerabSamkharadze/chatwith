import { z } from 'zod';
import { SLUG } from '../slug.js';
import { localizedTextSchema } from './localized-text.js';
import { PRONOUNS } from './pronouns.js';

/** What every kind of persona is called and how it signs. */
const identityShape = {
  id: z.string().regex(SLUG),
  name: localizedTextSchema,
  /** The name as used inside a sentence. */
  shortName: localizedTextSchema,
  /** How the instructions given to the model refer to the persona. */
  pronoun: z.enum(PRONOUNS),
  role: localizedTextSchema,
  monogram: localizedTextSchema,
  signature: localizedTextSchema,
};

/**
 * A person from history, rebuilt from what they wrote and from what people
 * who knew them recorded.
 */
const historicalDefinitionSchema = z.object({
  kind: z.literal('historical'),
  ...identityShape,
  born: z.number().int(),
  died: z.number().int(),
  places: localizedTextSchema,
  /** English fragments placed into the instructions given to the model. */
  briefing: z.object({
    /** The language the persona wrote in, by its English name. */
    language: z.string().min(1),
    /** The country the persona belonged to and keeps watching. */
    homeland: z.string().min(1),
    /** The moment the persona speaks from in `his_era` mode. */
    eraVantage: z.string().min(1),
    /** Points the model must keep in mind about this person in particular. */
    cautions: z.array(z.string().min(1)),
  }),
  /** Ids of documents placed into the prompt in full. */
  coreTexts: z.array(z.string().min(1)),
});

/** A character of a book, rebuilt from the book and its study. */
const characterDefinitionSchema = z.object({
  kind: z.literal('character'),
  ...identityShape,
  /** The book the character comes from. */
  workId: z.string().regex(SLUG),
  /** The character's id in the cast of the book, as its study found them. */
  castId: z.string().regex(SLUG),
  /** English fragments placed into the instructions given to the model. */
  briefing: z.object({
    /** Points the model must keep in mind about this character in particular. */
    cautions: z.array(z.string().min(1)),
  }),
});

/**
 * What a person writes down to define a voice. Everything learned from the
 * source material lives in the persona's builds instead.
 */
export const personaDefinitionSchema = z.discriminatedUnion('kind', [
  historicalDefinitionSchema,
  characterDefinitionSchema,
]);
export type PersonaDefinition = z.infer<typeof personaDefinitionSchema>;
export type HistoricalDefinition = z.infer<typeof historicalDefinitionSchema>;
export type CharacterDefinition = z.infer<typeof characterDefinitionSchema>;
