import { CONVERSATION_MODES, type ConversationMode } from '@marginalia/contract';
import { z } from 'zod';
import { localizedTextSchema } from './localized-text.js';

export const EXEMPLAR_REGISTERS = [
  'polemical',
  'ironic',
  'warm',
  'didactic',
  'lyrical',
  'narrative',
  'plain',
] as const;

/** The tone an authentic passage is written in. */
export type ExemplarRegister = (typeof EXEMPLAR_REGISTERS)[number];

/** An authentic passage placed in the prompt so the model hears the manner. */
export const exemplarSchema = z.object({
  id: z.string().min(1),
  documentId: z.string().min(1),
  register: z.enum(EXEMPLAR_REGISTERS),
  passage: z.string().min(1),
});
export type Exemplar = z.infer<typeof exemplarSchema>;

/** How a conversation in one mode opens. */
const modeCardSchema = z.object({
  mode: z.enum(CONVERSATION_MODES),
  greeting: localizedTextSchema,
  starters: z.array(localizedTextSchema).min(1),
});

/** The part of a voice's public card that is written from its profile. */
export const builtCardSchema = z
  .object({
    essence: localizedTextSchema,
    voice: localizedTextSchema,
    sources: localizedTextSchema,
    waitingLines: z.array(localizedTextSchema).min(1),
    modes: z.array(modeCardSchema),
  })
  .refine(coversEveryModeOnce, { message: 'card must describe every conversation mode once' });
export type BuiltCard = z.infer<typeof builtCardSchema>;

/** The part of a card that belongs to one conversation mode. */
export function modeCardOf(card: BuiltCard, mode: ConversationMode): BuiltCard['modes'][number] {
  const modeCard = card.modes.find((entry) => entry.mode === mode);
  if (!modeCard) throw new Error(`The card does not describe the mode ${mode}`);
  return modeCard;
}

function coversEveryModeOnce(card: { modes: { mode: ConversationMode }[] }): boolean {
  const modes = card.modes.map((entry) => entry.mode);
  return (
    modes.length === CONVERSATION_MODES.length &&
    CONVERSATION_MODES.every((mode) => modes.includes(mode))
  );
}

export const buildManifestSchema = z.object({
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  /** Fingerprint of the corpus the build was studied from. */
  corpusFingerprint: z.string().min(1),
  model: z.string().min(1),
});
export type BuildManifest = z.infer<typeof buildManifestSchema>;

/** Everything a finished study produces for one persona. */
export interface PersonaBuild {
  manifest: BuildManifest;
  /** The character study, in the persona's own language. */
  profile: string;
  exemplars: Exemplar[];
  card: BuiltCard;
}
