/**
 * Text helpers shared by the corpus, the study pipeline and the evaluation
 * checks. Matching is done on a normalised form so that differences in
 * whitespace, quotation marks and dashes between editions do not count.
 */

const QUOTATION_MARKS = /[„“”«»‟"]/g;
const APOSTROPHES = /[‘’‚‛']/g;
const DASHES = /[‐‑‒–—―]/g;
/** Soft hyphen, zero-width space, non-joiner and joiner, byte-order mark. */
const INVISIBLE = /[\u00AD\u200B-\u200D\uFEFF]/g;
const WHITESPACE = /\s+/g;
const PARAGRAPH_BREAK = /\n\s*\n/;
const PARAGRAPH_SEPARATOR = '\n\n';

/** Reduces a text to the form used for verbatim matching. */
export function normalizeForMatching(text: string): string {
  return text
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(QUOTATION_MARKS, '"')
    .replace(APOSTROPHES, "'")
    .replace(DASHES, '-')
    .replace(WHITESPACE, ' ')
    .trim();
}

/** Whether `passage` occurs word for word in a text already normalised. */
export function containsPassage(normalizedText: string, passage: string): boolean {
  const needle = normalizeForMatching(passage);
  return needle.length > 0 && normalizedText.includes(needle);
}

/** Paragraphs of a text: runs of lines separated by blank lines. */
export function splitParagraphs(text: string): string[] {
  return text
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

/**
 * Cuts a long text into consecutive segments of at most `maxCharacters`,
 * breaking only between paragraphs. A single paragraph longer than the limit
 * becomes a segment of its own.
 */
export function splitIntoSegments(text: string, maxCharacters: number): string[] {
  const segments: string[] = [];
  let current = '';
  for (const paragraph of splitParagraphs(text)) {
    const extended = current ? current + PARAGRAPH_SEPARATOR + paragraph : paragraph;
    if (current && extended.length > maxCharacters) {
      segments.push(current);
      current = paragraph;
    } else {
      current = extended;
    }
  }
  if (current) segments.push(current);
  return segments;
}

/** Number of words in a text, for length limits and reports. */
export function countWords(text: string): number {
  return text.trim().match(/\S+/g)?.length ?? 0;
}
