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

/**
 * The part of a voice's public card that is written from its profile. Whether
 * it describes the modes of its kind of persona is checked with `coversModes`.
 */
export const builtCardSchema = z
  .object({
    essence: localizedTextSchema,
    voice: localizedTextSchema,
    sources: localizedTextSchema,
    waitingLines: z.array(localizedTextSchema).min(1),
    modes: z.array(modeCardSchema).min(1),
  })
  .refine(describesEachModeOnce, { message: 'card must describe no mode twice' });
export type BuiltCard = z.infer<typeof builtCardSchema>;

/** The part of a card that belongs to one conversation mode. */
export function modeCardOf(card: BuiltCard, mode: ConversationMode): BuiltCard['modes'][number] {
  const modeCard = card.modes.find((entry) => entry.mode === mode);
  if (!modeCard) throw new Error(`The card does not describe the mode ${mode}`);
  return modeCard;
}

/** Whether a card describes exactly these modes, in this order: the main one first. */
export function coversModes(card: BuiltCard, modes: readonly ConversationMode[]): boolean {
  const described = card.modes.map((entry) => entry.mode);
  return (
    described.length === modes.length && modes.every((mode, index) => described[index] === mode)
  );
}

function describesEachModeOnce(card: { modes: { mode: ConversationMode }[] }): boolean {
  const modes = card.modes.map((entry) => entry.mode);
  return new Set(modes).size === modes.length;
}

/** What one chapter of a book holds, as the standing prompt of its characters shows it. */
export const chapterSummarySchema = z.object({
  chapterId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
});
export type ChapterSummary = z.infer<typeof chapterSummarySchema>;

export const buildManifestSchema = z.object({
  id: z.string().min(1),
  createdAt: z.iso.datetime(),
  /**
   * Fingerprint of the material the build was studied from: the corpus of a
   * person from history, or the study of the book of a character.
   */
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

/** The build of a character of a book, which also holds what each chapter of the book tells. */
export interface CharacterBuild extends PersonaBuild {
  map: ChapterSummary[];
}
