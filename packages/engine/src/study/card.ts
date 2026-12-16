import { LANGUAGES, MODES_OF_KIND } from '@marginalia/contract';
import { z } from 'zod';
import type { Corpus } from '../corpus/corpus.js';
import { countWords } from '../corpus/text.js';
import { ModelOutputIncompleteError } from '../model/model-error.js';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import { builtCardSchema, type BuiltCard } from '../persona/persona-build.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms, type PronounForms } from '../persona/pronouns.js';
import { LANGUAGE_NAMES } from '../prompt/languages.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { studyFrame } from './study-markup.js';

const localized = z.object({ ka: z.string(), en: z.string() });
const opening = z.object({ greeting: localized, starters: z.array(localized) });

export const cardOutputSchema = z.object({
  essence: localized,
  voice: localized,
  sources: localized,
  waiting_lines: z.array(localized),
  observer: opening,
  his_era: opening,
});
export type CardOutput = z.infer<typeof cardOutputSchema>;

/**
 * Asks for the card that introduces the persona and for the openings of its
 * conversations, written from the character study.
 */
export function cardRequest(
  definition: HistoricalDefinition,
  corpus: Corpus,
  profile: string,
): ModelRequest {
  const languages = LANGUAGES.map((code) => `${LANGUAGE_NAMES[code]} (${code})`).join(' and ');
  const forms = pronounForms(definition.pronoun);
  const { he, him, his, hisAlone } = forms;
  return {
    purpose: 'study.card',
    ...MODEL_SETTINGS.card,
    system: studyFrame(definition),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('corpus_outline', {}, outline(corpus, forms)),
          element('character_study', {}, profile),
          `Above are an outline of the texts gathered on ${him} and the study of ${his} character. Write the card that introduces ${him} to readers, and the openings of the two kinds of conversation. Every text is written in ${languages}; the versions say the same thing, each in the natural words of its own language.`,
          points('The card, in the third person:', [
            `essence: two or three sentences on who ${he} was and why ${he} is worth writing to. No list of titles, no superlatives.`,
            `voice: two or three sentences on how ${he} speaks and what a reader should expect of ${him}: ${his} tone, ${his} irony, what ${he} will not do.`,
            'sources: one or two sentences on what this reconstruction is made from, plain and exact, using the figures of the outline.',
            `waiting_lines: four short lines shown while ${he} writes a reply, in the present tense, each a small picture from ${his} world of work. At most six words each.`,
          ]),
          points(`The openings, in ${his} own words and manner:`, [
            `observer.greeting: ${his} first words in a conversation where ${he} speaks from today, having watched ${his} country and the world since ${his} death. Two or three sentences that make plain that ${he} sees the present, without explaining how, and that invite a letter.`,
            `observer.starters: four questions a present-day reader might open with, in the reader's voice, each under ten words and each in a different direction: a conviction of ${hisAlone} applied to today, what became of ${his} country, a work of ${hisAlone}, something personal.`,
            `his_era.greeting: ${his} first words in a conversation set in ${definition.briefing.eraVantage}; ${he} knows nothing of later times. Two or three sentences.`,
            `his_era.starters: four questions a reader might ask ${him} there, on the same pattern.`,
          ]),
          'Neither greeting turns a letter away: a reader may come with a question, a quarrel or a grief.',
          `Invent nothing about ${his} life, and quote nothing that the study does not quote.`,
        ),
      },
    ],
    format: cardOutputSchema,
  };
}

/** How much of each kind of text the corpus holds. */
function outline(corpus: Corpus, { him }: PronounForms): string {
  const byGenre = Map.groupBy(corpus.ownDocuments, (document) => document.genre);
  const own = [...byGenre].map(([genre, documents]) => {
    const words = documents.reduce((total, document) => total + countWords(document.text), 0);
    return `${genre}: ${documents.length} texts, ${words} words`;
  });
  const others = corpus.documents.length - corpus.ownDocuments.length;
  return [...own, `texts about ${him} by others: ${others}`].join('\n');
}

/** The card as it is kept in a build; fails when the model left a part of it empty. */
export function toBuiltCard(output: CardOutput): BuiltCard {
  const parsed = builtCardSchema.safeParse({
    essence: output.essence,
    voice: output.voice,
    sources: output.sources,
    waitingLines: output.waiting_lines,
    modes: MODES_OF_KIND.historical.map((mode) => ({ mode, ...output[mode] })),
  });
  if (!parsed.success) {
    throw new ModelOutputIncompleteError(
      `The card is incomplete: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
