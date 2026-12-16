import { countWords, normalizeForMatching } from './text.js';

/** Text between a pair of quotation marks of any common kind. */
const QUOTED = /[„“«"]([^„“”«»"]+)[“”»"]/g;
/**
 * Punctuation that may sit at the edges of a quotation without belonging to the quoted words,
 * single quotation marks included: a quotation may open or close inside a speech of the source.
 */
const EDGE_PUNCTUATION = /^[\s.,;:!?…'‘’-]+|[\s.,;:!?…'‘’-]+$/g;
/** Fewest words for quoted text to count as a quotation rather than a title or a term. */
const MIN_QUOTATION_WORDS = 4;
/** Most words of narration that may stand in the source between two parts of one speech. */
const MAX_SPEECH_TAG_WORDS = 8;

/*
 * Where a quotation may differ from its source, in the form used for matching: an
 * ellipsis where words are left out; the end of a clause, where the source may break
 * a speech with the words that say who speaks; and a quotation mark, which a
 * quotation inside a quotation turns from double to single.
 */
const ELLIPSIS = String.raw` ?\[?(?:…|\.\.\.)\]? ?`;
const CLAUSE_END = String.raw`[,.!?;:] `;
const QUOTATION_MARK = String.raw`"|(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])`;
const MARKS = new RegExp(`(${ELLIPSIS}|${CLAUSE_END}|${QUOTATION_MARK})`, 'u');
const IS_ELLIPSIS = new RegExp(`^(?:${ELLIPSIS})$`);
const IS_CLAUSE_END = new RegExp(`^(?:${CLAUSE_END})$`);

/** Words left out of a quotation: anything within the same text of the source. */
const LEFT_OUT = String.raw`[^\n]*?`;
/** After the end of a clause: a space, or narration between a closing and an opening mark. */
const SPEECH_TAG = String.raw`(?: |"(?: [^\s"]+){1,${MAX_SPEECH_TAG_WORDS}} ")`;
const ANY_QUOTATION_MARK = `["']`;
const PATTERN_SYNTAX = /[\\^$.*+?()[\]{}|/-]/g;

/** The texts a persona may quote, in which a quotation is looked up word for word. */
export interface PassageSource {
  /** Whether these very words stand in the source. */
  hasPassage(passage: string): boolean;
  /** Whether a quotation stands in one text of the source, as `quotationStandsIn` allows. */
  hasQuotation(quotation: string): boolean;
  /** The titles of the source and of its texts, which a reply may name in quotation marks. */
  readonly titles: readonly string[];
}

/**
 * Quotations in `text` that are not in the source: stretches in quotation
 * marks, long enough to be a quotation and not a title of the source, that are
 * nowhere in it in these very words.
 */
export function findUnverifiedQuotations(text: string, source: PassageSource): string[] {
  const titles = new Set(source.titles.map(titleForm));
  return [...text.matchAll(QUOTED)]
    .map((match) => (match[1] ?? '').replace(EDGE_PUNCTUATION, ''))
    .filter((quoted) => countWords(quoted) >= MIN_QUOTATION_WORDS)
    .filter((quoted) => !titles.has(titleForm(quoted)) && !source.hasQuotation(quoted));
}

/**
 * Whether a quotation stands in one line of a text normalised for matching,
 * where each line is one text of the source. Its words must be there as they
 * are, but in the ways quotations are made: words left out where it shows an
 * ellipsis, one speech quoted whole where the source breaks it with a few
 * words of narration, and quotation marks inside it single where the source
 * has them double.
 */
export function quotationStandsIn(normalizedText: string, quotation: string): boolean {
  const pieces = normalizeForMatching(quotation).split(MARKS);
  const pattern = pieces
    .map((piece, index) => (index % 2 === 0 ? piece.replace(PATTERN_SYNTAX, '\\$&') : mark(piece)))
    .join('');
  return new RegExp(pattern).test(normalizedText);
}

/** What a mark of a quotation may stand for in the source. */
function mark(piece: string): string {
  if (IS_ELLIPSIS.test(piece)) return LEFT_OUT;
  if (IS_CLAUSE_END.test(piece)) return `\\${piece.charAt(0)}${SPEECH_TAG}`;
  return ANY_QUOTATION_MARK;
}

function titleForm(title: string): string {
  return normalizeForMatching(title).toLowerCase();
}
