import type { Corpus } from './corpus.js';
import { countWords } from './text.js';

/** Text between a pair of quotation marks of any common kind. */
const QUOTED = /[„“«"]([^„“”«»"]+)[“”»"]/g;
/** Punctuation that may sit at the edges of a quotation without belonging to the quoted words. */
const EDGE_PUNCTUATION = /^[\s.,;:!?…-]+|[\s.,;:!?…-]+$/g;
/** Fewest words for quoted text to count as a quotation rather than a title or a term. */
const MIN_QUOTATION_WORDS = 4;

/**
 * Quotations in `text` that the persona did not write: stretches in quotation
 * marks, long enough to be a quotation, that are nowhere in the corpus in
 * these very words.
 */
export function findUnverifiedQuotations(text: string, corpus: Corpus): string[] {
  return [...text.matchAll(QUOTED)]
    .map((match) => (match[1] ?? '').replace(EDGE_PUNCTUATION, ''))
    .filter((quoted) => countWords(quoted) >= MIN_QUOTATION_WORDS)
    .filter((quoted) => !corpus.hasOwnPassage(quoted));
}
