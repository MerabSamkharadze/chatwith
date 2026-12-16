import { z } from 'zod';
import type { Corpus } from '../corpus/corpus.js';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { Exemplar, ExemplarRegister } from '../persona/persona-build.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms } from '../persona/pronouns.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import type { ReadingNotes } from './reading-notes.js';
import { studyFrame } from './study-markup.js';

/**
 * The most passages of one register that are placed in the prompt to show the
 * persona's manner. Every conversation carries them, so the number is kept small.
 */
export const EXEMPLARS_PER_REGISTER = 4;

export const exemplarSelectionSchema = z.object({ selected: z.array(z.string()) });
export type ExemplarSelection = z.infer<typeof exemplarSelectionSchema>;

/** Every passage the reading put forward, with an id to choose it by. */
export function candidateExemplars(notes: readonly ReadingNotes[]): Exemplar[] {
  return notes
    .flatMap(({ documentId, passages }) => passages.map((passage) => ({ documentId, ...passage })))
    .map((candidate, index) => ({ id: `p${index + 1}`, ...candidate }));
}

/** Asks which of the candidate passages of one register best show the persona's manner. */
export function exemplarRequest(
  definition: HistoricalDefinition,
  corpus: Corpus,
  profile: string,
  register: ExemplarRegister,
  candidates: readonly Exemplar[],
): ModelRequest {
  const listed = candidates.map(({ id, documentId, passage }) => {
    const { genre, period } = corpus.get(documentId);
    return element('passage', { id, document: documentId, genre, period }, passage);
  });
  const { he, him, his } = pronounForms(definition.pronoun);
  return {
    purpose: 'study.exemplars',
    ...MODEL_SETTINGS.exemplars,
    system: studyFrame(definition),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('character_study', {}, profile),
          element('candidates', { register }, listed.join('\n')),
          `Above are the study of ${his} character, and passages from ${his} own texts that the reading notes put forward as showing ${his} manner. All of them are in one register: ${register}.`,
          `Choose the passages that will stand in front of a language model as the measure of ${his} manner in this register, whenever it answers readers as ${him}.`,
          points('How to choose:', [
            `At most ${EXEMPLARS_PER_REGISTER} passages; fewer when fewer deserve the place.`,
            `Together they should come from as many kinds of text and periods of ${his} life as the candidates allow.`,
            `Prefer passages in which ${he} speaks in ${his} own name; the speech of a character only where it is plainly ${his} own voice.`,
            'Prefer the distinctive to the famous: a passage earns its place by sounding like no one else.',
            'Avoid two passages that show the same thing.',
          ]),
          'Return the ids of the chosen passages, the best first.',
        ),
      },
    ],
    format: exemplarSelectionSchema,
  };
}

/**
 * The chosen passages among the candidates of a register, in the order of the
 * candidates: those the model named first, up to the number a register may have.
 */
export function selectExemplars(
  candidates: readonly Exemplar[],
  { selected }: ExemplarSelection,
): Exemplar[] {
  const known = new Set(candidates.map((candidate) => candidate.id));
  const chosen = new Set(selected.filter((id) => known.has(id)).slice(0, EXEMPLARS_PER_REGISTER));
  return candidates.filter((candidate) => chosen.has(candidate.id));
}
