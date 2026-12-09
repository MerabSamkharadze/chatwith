import { LICENSE_PUBLIC_DOMAIN } from './manifest.mjs';
import { composeText, decodeEntities, dropParagraphs, tidyParagraph } from './text.mjs';

/**
 * The academic edition of Ilia Chavchavadze's works in twenty volumes, as the
 * digital library of the National Parliamentary Library of Georgia publishes
 * it: one page per volume, one section per work. In a section the author's
 * text comes first; the editors' notes follow it under a heading of their
 * own, and only the author's text is taken.
 */

const DOCUMENT_BASE = 'https://www.nplg.gov.ge/greenstone3/library/collection/akadgam1/document/';
/** Asks the library for the whole volume on one page. */
const WHOLE_DOCUMENT = '?ed=1';
const EDITION_NAME = 'ილია ჭავჭავაძე, „თხზულებანი“ (აკადემიური გამოცემა)';
const LIBRARY_NAME = 'საქართველოს პარლამენტის ეროვნული ბიბლიოთეკის ციფრული ბიბლიოთეკა';

/** Volumes by the key the list of works uses: the numeral on the cover and the library's id. */
export const VOLUMES = {
  1: { numeral: 'I', document: 'HASH0117bb0936cfc083e96d3048' },
  2: { numeral: 'II', document: 'HASH01aeec530fc1cd94c992b6dd' },
  3: { numeral: 'III', document: 'HASH9c9d530fc1d94ae992b6df' },
  4: { numeral: 'IV', document: 'HASHe422192e5c31babec9f8ed' },
  5: { numeral: 'V', document: 'HASH0117c0b936cfd743e96df348' },
  6: { numeral: 'VI', document: 'HASH01d789bae4cfff592bbe2fbb' },
  7: { numeral: 'VII', document: 'HASH019c9d531378794ae9932db9' },
  8: { numeral: 'VIII', document: 'HASH0182c613773793560c4b192e' },
  9: { numeral: 'IX', document: 'HASHe622292fdc39bafecbf91d' },
  10: { numeral: 'X', document: 'HASH0117c19936cfdac3e96e1148' },
  11: { numeral: 'XI', document: 'HASH01d799bc64d7ff992dbe5fbc' },
  12: { numeral: 'XII', document: 'HASH019c9d53140ab94ae9934002' },
  13: { numeral: 'XIII', document: 'HASH01874613f73823561e4b2b2e' },
  14: { numeral: 'XIV', document: 'HASH8a5253140abd0189934003' },
  15: { numeral: 'XV', document: 'HASH01e49a246e98339acdcb60f4' },
  '16-1': { numeral: 'XVI (1)', document: 'HASH01ed01d3894c4e1e802ef4c1' },
  '16-2': { numeral: 'XVI (2)', document: 'HASH01ed0213894e5e1e90aef545' },
  17: { numeral: 'XVII', document: 'HASH01876353fa7826fe1ec02ba3' },
  18: { numeral: 'XVIII', document: 'HASH01bf0057851fdbb8f1270183' },
  19: { numeral: 'XIX', document: 'HASHaee453140abd93c9934003' },
  20: { numeral: 'XX', document: 'HASH01e29a146d182b9a8dc160e4' },
};

const SECTION_TEXT = /<div class="sectionText" id="text(HASH[0-9a-f]+(?:\.\d+)*)"[^>]*>/g;
const SECTION_HEADER = '<table class="sectionHeader"';
/** The heading of a section: its number, which the volume itself lacks, and its title. */
const SECTION_TITLE =
  /<p class="[^"]*sectionHeader">\s*(?:<span class="sectionNumberSpan">[^<]*<\/span>\s*)?<span>([^<]*)<\/span>/;
/** The number some volumes print before a title. */
const TITLE_NUMBERING = /^\d+\.\s*/;
/** An untitled poem stands under asterisks, with its opening words in parentheses. */
const UNTITLED = /^\*(?:\s*\*)*\s*\((.+)\)$/;
const PARAGRAPH_OPEN = /<div name="[^"]*"[^>]*>/;
const PARAGRAPH_CLOSE = '</div>';
const TABLE_OPEN = '<table';
const LINE_BREAK = '\n';

/** Dots printed in white: the edition's way to indent a line of verse. */
const HIDDEN_INDENT = /<font color="White">[^<]*<\/font>/g;
/** Text set above the line; the edition often splits one such run into several. */
const SUPERSCRIPT = /<sup>([^<]*)<\/sup>/g;
const SUPERSCRIPT_JOINT = /<\/sup><sup>/g;
/** A reference to a footnote, as it is set above the line: a number or asterisks. */
const FOOTNOTE_REFERENCE = /^(?:[1-9]\d*\.?|\*+)$/;
/** A fraction above the line, as in 24 1/4. */
const FRACTION = /^\d+\/\d+$/;
/** A reference to a footnote printed as asterisks after a word; the note itself begins a line. */
const ASTERISK_REFERENCE = /(?<=[^\s*(])\*+(?=[\s.,;:!?)]|$)/gm;
const TAG = /(<[^>]+>)/;
const TAG_NAME = /^<\/?([a-zA-Z0-9]+)/;
const BOLD_TAG = 'b';
const LINE_BREAK_TAG = 'br';
/** Tags that carry no text of their own: those that change how it looks, and pictures. */
const TEXTLESS_TAGS = new Set(['p', 'i', 'u', 'font', 'span', 'img']);
const WHITESPACE_RUN = /\s+/g;

/**
 * Labels that open the editors' description of the sources of a text: its
 * manuscripts and printings. The misspellings are the edition's.
 */
const SOURCES_LABEL = /^[„“"]?(?:ხელნაწერი|ხელნწერი|ხელნაწერა|ავტოგრაფი|ნაბეჭდი)\s*:/;
const DATE_LABEL = /^თარიღი\s*:/;
const PRINTED_LABEL = /^[„“"]?ნაბეჭდი\s*:/;
/** How many paragraphs above the description of sources the heading of the notes may stand. */
const HEADING_SEARCH_DISTANCE = 3;
const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu;
/** A word long enough to tell one title from another, or a number. */
const TITLE_WORD = /\p{L}{4,}|\d+/gu;

/**
 * What the editors put into the author's text. A paragraph or a line that is
 * all in square brackets is theirs, such as a date they worked out (a
 * paragraph sometimes lacks the closing bracket); so are a footnote that ends
 * with their mark and a remark on the manuscript.
 */
const EDITORS_BRACKETS = /^\[[^\]]*\][.:]?$/;
const EDITORS_OPEN_BRACKET = /^\[[^\]]*$/;
const EDITORS_MARK = /(?:^|[\s.(])რედ\.\)?$/;
const EDITORS_REMARKS = new Set(['(ხელმოუწერელია)']);

/** A year of the author's life (1837–1907): a later printing does not date the writing. */
const YEAR_OF_LIFE = /(?<!\d)(?:183[7-9]|18[4-9]\d|190[0-7])(?!\d)/;

export function rawNameOf(volume) {
  return `nplg/volume-${volume}.html`;
}

function volumeOf(key) {
  const volume = VOLUMES[key];
  if (!volume) throw new Error(`Unknown volume “${key}”`);
  return volume;
}

export function sourceOf(work, retrievedOn) {
  const { numeral, document } = volumeOf(work.volume);
  return {
    name: `${EDITION_NAME}, ტომი ${numeral} — ${LIBRARY_NAME}`,
    url: `${DOCUMENT_BASE}${document}${WHOLE_DOCUMENT}#${document}.${work.section}`,
    license: LICENSE_PUBLIC_DOMAIN,
    retrievedOn,
  };
}

/** Stores the page of every volume that is not in the raw store yet. */
export async function downloadVolumes(volumes, store, client) {
  for (const key of new Set(volumes)) {
    if (store.has(rawNameOf(key))) continue;
    const url = DOCUMENT_BASE + volumeOf(key).document + WHOLE_DOCUMENT;
    await store.put(rawNameOf(key), await client.getText(url));
  }
}

/** The sections of a volume page by number, such as `2.11`. */
export function readSections(html) {
  const starts = [...html.matchAll(SECTION_TEXT)];
  const sections = new Map();
  starts.forEach((start, index) => {
    const headerAt = html.lastIndexOf(SECTION_HEADER, start.index);
    const end =
      index + 1 < starts.length
        ? html.lastIndexOf(SECTION_HEADER, starts[index + 1].index)
        : html.length;
    const [, id] = start;
    const number = id.split('.').slice(1).join('.');
    const printed = SECTION_TITLE.exec(html.slice(headerAt, start.index))?.[1];
    if (printed === undefined) throw new Error(`Section ${number} has no title`);
    sections.set(number, {
      number,
      title: readTitle(printed),
      html: html.slice(start.index + start[0].length, end),
    });
  });
  return sections;
}

/** The title of a work without the numbering; an untitled poem goes by its opening words. */
function readTitle(printed) {
  const title = tidyParagraph(decodeEntities(printed)).replace(TITLE_NUMBERING, '');
  return UNTITLED.exec(title)?.[1].trim() ?? title;
}

/**
 * The author's text of a section, the heading under which the editors' notes
 * begin, and the year they give for the text. A section that is laid out
 * differently names the opening words of its notes in `notesFrom`; `editorial`
 * lists the opening words of paragraphs the editors put into the text.
 */
export function extractWork(section, { notesFrom, editorial = [] } = {}) {
  if (section.html.includes(TABLE_OPEN)) {
    throw new Error(`Section ${section.number} holds a table, which is not supported`);
  }
  const paragraphs = section.html.split(PARAGRAPH_OPEN).slice(1).map(readParagraph);
  const notesAt =
    notesFrom === undefined
      ? findNotesHeading(paragraphs, section)
      : findParagraph(paragraphs, section, notesFrom);
  const before = paragraphs.slice(0, notesAt);
  const own = before.filter((paragraph) => !isEditorsParagraph(paragraph.text));
  const [unsupported] = own.flatMap((paragraph) => paragraph.unsupported);
  if (unsupported !== undefined) {
    throw new Error(`Section ${section.number}: unsupported markup <${unsupported}>`);
  }
  const texts = own.map((paragraph) =>
    withoutEditorsLines(paragraph.text).replace(ASTERISK_REFERENCE, ''),
  );
  return {
    text: composeText(dropParagraphs(texts, editorial)),
    notesHeading: paragraphs[notesAt].text,
    dating: readDating(
      before.flatMap((paragraph) => editorsBracketsOf(paragraph.text)),
      paragraphs.slice(notesAt),
    ),
  };
}

/** One paragraph: its text, the bold text it opens with, and the markup that is not understood. */
function readParagraph(chunk) {
  const end = chunk.indexOf(PARAGRAPH_CLOSE);
  const html = (end === -1 ? chunk : chunk.slice(0, end))
    .replace(HIDDEN_INDENT, '')
    .replace(SUPERSCRIPT_JOINT, '')
    .replace(SUPERSCRIPT, readSuperscript);
  const spans = [];
  const unsupported = [];
  let boldDepth = 0;
  for (const piece of html.split(TAG)) {
    const name = TAG_NAME.exec(piece)?.[1].toLowerCase();
    if (name === undefined) {
      spans.push({ text: decodeEntities(piece).replace(WHITESPACE_RUN, ' '), bold: boldDepth > 0 });
    } else if (name === BOLD_TAG) {
      boldDepth += piece.startsWith('</') ? -1 : 1;
    } else if (name === LINE_BREAK_TAG) {
      spans.push({ text: LINE_BREAK, bold: boldDepth > 0 });
    } else if (!TEXTLESS_TAGS.has(name)) {
      unsupported.push(name);
    }
  }
  const plainAt = spans.findIndex((span) => !span.bold && span.text.trim() !== '');
  const opening = plainAt === -1 ? spans : spans.slice(0, plainAt);
  return {
    text: tidyParagraph(spans.map((span) => span.text).join('')),
    opening: tidyParagraph(opening.map((span) => span.text).join('')),
    unsupported,
  };
}

/**
 * What a superscript leaves in the text: nothing for a reference to a footnote
 * (inside a word it would break the wording), the figures of a fraction, and
 * the tag itself for anything else, so that it is reported.
 */
function readSuperscript(superscript, content) {
  const text = content.trim();
  if (text === '' || FOOTNOTE_REFERENCE.test(text)) return '';
  return FRACTION.test(text) ? ` ${text}` : superscript;
}

/**
 * Index of the heading of the editors' notes. It stands above the description
 * of the sources and repeats the title, though often in other words: the
 * paragraph right above the description counts when it opens in bold and
 * shares a word with the title. A looser rule would take the date or the
 * signature that ends a text for the heading where the editors left it out.
 */
function findNotesHeading(paragraphs, section) {
  const sourcesAt = paragraphs.findIndex((paragraph) => SOURCES_LABEL.test(paragraph.text));
  if (sourcesAt === -1) {
    throw new Error(`Section ${section.number} has no description of its sources`);
  }
  const above = [];
  for (
    let index = sourcesAt - 1;
    index >= 0 && above.length < HEADING_SEARCH_DISTANCE;
    index -= 1
  ) {
    if (paragraphs[index].text !== '') above.push(index);
  }
  const title = lettersOf(section.title);
  const titled = above.find((index) => lettersOf(paragraphs[index].text) === title);
  if (titled !== undefined) return titled;
  const [nearest] = above;
  const heading = paragraphs[nearest];
  if (heading && heading.opening !== '' && shareWord(heading.text, section.title)) return nearest;
  throw new Error(
    `Section ${section.number}: no heading of the notes above the description of sources`,
  );
}

/** A title reduced to what two printings of it share: its letters and digits. */
function lettersOf(text) {
  return text.replace(TITLE_NUMBERING, '').replace(NOT_LETTER_OR_DIGIT, '').toLowerCase();
}

function shareWord(heading, title) {
  const words = new Set(title.match(TITLE_WORD));
  return (heading.match(TITLE_WORD) ?? []).some((word) => words.has(word));
}

/** Index of the only paragraph that begins with the given words. */
function findParagraph(paragraphs, section, opening) {
  const found = paragraphs.flatMap((paragraph, index) =>
    paragraph.text.startsWith(opening) ? [index] : [],
  );
  if (found.length !== 1) {
    throw new Error(
      `Section ${section.number}: “${opening}” opens ${found.length} paragraphs, not one`,
    );
  }
  return found[0];
}

function isEditorsParagraph(text) {
  return (
    EDITORS_BRACKETS.test(text) ||
    EDITORS_OPEN_BRACKET.test(text) ||
    EDITORS_MARK.test(text) ||
    EDITORS_REMARKS.has(text)
  );
}

/** What the editors set in brackets in a paragraph: all of it, or single lines. */
function editorsBracketsOf(text) {
  if (isEditorsParagraph(text)) return [text];
  return text.split(LINE_BREAK).filter((line) => EDITORS_BRACKETS.test(line));
}

function withoutEditorsLines(text) {
  return text
    .split(LINE_BREAK)
    .filter((line) => !EDITORS_BRACKETS.test(line))
    .join(LINE_BREAK);
}

/**
 * The year of a text and what it rests on: the date the editors worked out
 * and set in brackets under the text, else the first printing in the
 * author's lifetime, else the date their notes give.
 */
function readDating(editorsBrackets, notes) {
  const yearAfter = (label) =>
    YEAR_OF_LIFE.exec(notes.find((paragraph) => label.test(paragraph.text))?.text ?? '')?.[0];
  const established = YEAR_OF_LIFE.exec(editorsBrackets.at(-1) ?? '')?.[0];
  if (established) return { year: established, basis: 'written' };
  const printed = yearAfter(PRINTED_LABEL);
  if (printed) return { year: printed, basis: 'printed' };
  const dated = yearAfter(DATE_LABEL);
  return dated ? { year: dated, basis: 'written' } : undefined;
}
