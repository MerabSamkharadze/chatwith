/**
 * Plain-text helpers shared by the sources. A cleaned document is a list of
 * paragraphs; a paragraph is one or more lines (verse keeps its lines).
 */

const LINE_BREAK = '\n';
const PARAGRAPH_BREAK = '\n\n';
const NO_BREAK_SPACE = String.fromCharCode(0x00a0);
/** Soft hyphen, zero-width space, non-joiner, joiner and byte-order mark. */
const INVISIBLE_CODES = [0x00ad, 0x200b, 0x200c, 0x200d, 0xfeff];
const INVISIBLE = new RegExp(`[${String.fromCharCode(...INVISIBLE_CODES)}]`, 'g');
const SPACE_RUN = /[ \t]+/g;

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  nbsp: ' ',
  bdquo: '„',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  laquo: '«',
  raquo: '»',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  bull: '•',
};
const ENTITY = /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g;
const HEXADECIMAL = 16;
const DECIMAL = 10;

/** Replaces HTML character references; an unknown name is an error, not a guess. */
export function decodeEntities(text) {
  return text.replace(ENTITY, (reference, name) => {
    if (name.startsWith('#x')) return String.fromCodePoint(parseInt(name.slice(2), HEXADECIMAL));
    if (name.startsWith('#')) return String.fromCodePoint(parseInt(name.slice(1), DECIMAL));
    const character = NAMED_ENTITIES[name];
    if (character === undefined) throw new Error(`Unknown character reference ${reference}`);
    return character;
  });
}

/** One line of text with ordinary spacing and no invisible characters. */
export function tidyLine(line) {
  return line.replaceAll(NO_BREAK_SPACE, ' ').replace(INVISIBLE, '').replace(SPACE_RUN, ' ').trim();
}

/** Tidies every line of a paragraph and drops the lines left empty. */
export function tidyParagraph(paragraph) {
  return paragraph
    .split(LINE_BREAK)
    .map(tidyLine)
    .filter((line) => line.length > 0)
    .join(LINE_BREAK);
}

/**
 * Removes the paragraphs that begin with the given words: notes a later editor
 * put into the text. Each opening must be found exactly once.
 */
export function dropParagraphs(paragraphs, openings) {
  let kept = paragraphs;
  for (const opening of openings) {
    const remaining = kept.filter((paragraph) => !paragraph.startsWith(opening));
    if (remaining.length !== kept.length - 1) {
      throw new Error(`“${opening}” was expected to open exactly one paragraph`);
    }
    kept = remaining;
  }
  return kept;
}

/** The text of a document: paragraphs separated by one blank line, ending with a newline. */
export function composeText(paragraphs) {
  const kept = paragraphs.map(tidyParagraph).filter((paragraph) => paragraph.length > 0);
  if (kept.length === 0) throw new Error('A document cannot be empty');
  return kept.join(PARAGRAPH_BREAK) + LINE_BREAK;
}

export function countWords(text) {
  return text.trim().match(/\S+/g)?.length ?? 0;
}
