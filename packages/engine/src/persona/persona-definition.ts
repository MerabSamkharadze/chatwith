import { z } from 'zod';
import { SLUG } from '../slug.js';
import { localizedTextSchema } from './localized-text.js';

/**
 * What a person writes down to define a voice. Everything learned from the
 * source material lives in the persona's builds instead.
 */
export const personaDefinitionSchema = z.object({
  id: z.string().regex(SLUG),
  name: localizedTextSchema,
  /** The name as used inside a sentence. */
  shortName: localizedTextSchema,
  born: z.number().int(),
  died: z.number().int(),
  places: localizedTextSchema,
  role: localizedTextSchema,
  monogram: localizedTextSchema,
  signature: localizedTextSchema,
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
export type PersonaDefinition = z.infer<typeof personaDefinitionSchema>;
