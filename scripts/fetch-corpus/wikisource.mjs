import { LICENSE_CC_BY_SA } from './manifest.mjs';
import { fetchPages, pageUrl, queryAll } from './mediawiki.mjs';
import { composeText, dropParagraphs, tidyLine } from './text.mjs';

/**
 * Georgian Wikisource: transcriptions made by its contributors, one page per
 * work, published under CC BY-SA.
 */

const HOST = 'ka.wikisource.org';
const SOURCE_NAME = 'ვიკიწყარო — ქართული Wikisource (მონაწილეთა ტრანსკრიფცია)';
/** The namespace of the works themselves. */
const MAIN_NAMESPACE = '0';

/** Templates that only carry a page's header box. Anything else stops the run. */
const HEADER_TEMPLATES = new Set(['ანონსი', 'header']);
/** Sections that list links, not text. The first spelling is the wiki's own. */
const LINK_SECTIONS = new Set(['რესურსები ინეტრნეტში', 'რესურსები ინტერნეტში']);
const SECTION_HEADING = /^(=+)\s*(.*?)\s*\1$/;
const CATEGORY_LINK = /\[\[\s*(?:კატეგორია|Category)\s*:[^\]]*\]\]/g;
/** Tags that mark layout only: their content stays. */
const LAYOUT_TAG = /<\/?(?:poem|small|center|math)>/g;
const LINE_BREAK_TAG = /<br\s*\/?>/gi;
const INDENT = /^:+\s*/;
/** Bold and italic markup. */
const QUOTE_MARKUP = /'{2,}/g;
/** A line set in bold or italics from start to end: a heading, a speaker, a date line. */
const EMPHASISED_LINE = /^'{2,}(?:(?!'').)+(?:'{2,})?$/;
/** What is left on a line when a bold marker is broken across two lines. */
const STRAY_QUOTE_LINE = /^'+$/;
const LEFTOVER_MARKUP = /\{\{|\}\}|\[\[|\]\]|<[a-zA-Z/]|''/;
const DIALOGUE_DASH = /^[-‐‑‒–—―]/;
/**
 * In prose a run of lines this short is quoted verse and stays together; every
 * other line is a paragraph of its own.
 */
const MAX_VERSE_LINE_LENGTH = 50;
const VERSE_GENRES = new Set(['poem', 'long_poem']);

export function rawNameOf(work) {
  return `wikisource/${work.id}.wiki`;
}

export function sourceOf(work, retrievedOn) {
  return {
    name: SOURCE_NAME,
    url: pageUrl(HOST, work.page),
    license: LICENSE_CC_BY_SA,
    retrievedOn,
  };
}

/** Stores the wikitext of every work that is not in the raw store yet. */
export async function downloadPages(works, store, client) {
  const missing = works.filter((work) => !store.has(rawNameOf(work)));
  const pages = await fetchPages(
    client,
    HOST,
    missing.map((work) => work.page),
    { prop: 'revisions', rvprop: 'content', rvslots: 'main' },
  );
  for (const work of missing) {
    const wikitext = pages.get(work.page)?.revisions?.[0]?.slots.main.content;
    if (wikitext === undefined) throw new Error(`Wikisource has no page “${work.page}”`);
    await store.put(rawNameOf(work), wikitext);
  }
}

/** Titles of the works an author page links to and of those in the given categories. */
export async function listWorkPages(authorPage, categories, client) {
  const titles = new Set();
  const links = { prop: 'links', titles: authorPage, plnamespace: MAIN_NAMESPACE, pllimit: 'max' };
  for await (const part of queryAll(client, HOST, links)) {
    for (const page of part.pages) {
      for (const link of page.links ?? []) titles.add(link.title);
    }
  }
  for (const category of categories) {
    const members = {
      list: 'categorymembers',
      cmtitle: category,
      cmnamespace: MAIN_NAMESPACE,
      cmlimit: 'max',
    };
    for await (const part of queryAll(client, HOST, members)) {
      for (const member of part.categorymembers) titles.add(member.title);
    }
  }
  return titles;
}

/** Turns the wikitext of a page into the plain text of the work it holds. */
export function cleanWikitext(wikitext, work) {
  const body = stripHeaderTemplates(wikitext)
    .replace(CATEGORY_LINK, '')
    .replace(LAYOUT_TAG, '')
    .replace(LINE_BREAK_TAG, '\n');
  const lines = dropLinkSections(body.split('\n')).map(readLine);
  const paragraphs = toParagraphs(lines, VERSE_GENRES.has(work.genre));
  const text = composeText(dropParagraphs(paragraphs, work.editorial ?? []));
  const leftover = LEFTOVER_MARKUP.exec(text);
  if (leftover) throw new Error(`Markup left in ${work.id}: ${leftover[0]}`);
  return text;
}

function stripHeaderTemplates(wikitext) {
  let text = '';
  let depth = 0;
  for (let index = 0; index < wikitext.length; index += 1) {
    if (wikitext.startsWith('{{', index)) {
      if (depth === 0) assertHeaderTemplate(wikitext.slice(index + 2));
      depth += 1;
      index += 1;
    } else if (depth > 0 && wikitext.startsWith('}}', index)) {
      depth -= 1;
      index += 1;
    } else if (depth === 0) {
      text += wikitext[index];
    }
  }
  if (depth !== 0) throw new Error('A template is not closed');
  return text;
}

function assertHeaderTemplate(afterOpening) {
  const name = afterOpening.split(/[|}\n]/, 1)[0].trim();
  if (!HEADER_TEMPLATES.has(name)) throw new Error(`Unexpected template “${name}”`);
}

function dropLinkSections(lines) {
  const at = lines.findIndex((line) => SECTION_HEADING.test(line.trim()));
  if (at === -1) return lines;
  const title = SECTION_HEADING.exec(lines[at].trim())[2];
  if (!LINK_SECTIONS.has(title)) throw new Error(`Unexpected section “${title}”`);
  return lines.slice(0, at);
}

/** A line without its markup, and whether the markup set all of it in bold or italics. */
function readLine(line) {
  const content = tidyLine(line).replace(INDENT, '');
  const emphasised = EMPHASISED_LINE.test(content);
  const text = STRAY_QUOTE_LINE.test(content) ? '' : tidyLine(content.replace(QUOTE_MARKUP, ''));
  return { text, emphasised };
}

function toParagraphs(lines, verse) {
  const paragraphs = [];
  let run = { kind: undefined, texts: [] };
  const closeRun = () => {
    if (run.texts.length === 0) return;
    // Prose lines are paragraphs; verse and heading lines belong together.
    if (run.kind === 'prose') paragraphs.push(...run.texts);
    else paragraphs.push(run.texts.join('\n'));
  };
  for (const line of lines) {
    const kind = line.text === '' ? undefined : kindOf(line, verse);
    if (kind !== run.kind) {
      closeRun();
      run = { kind, texts: [] };
    }
    if (kind) run.texts.push(line.text);
  }
  closeRun();
  return paragraphs;
}

function kindOf(line, verse) {
  if (line.emphasised) return 'heading';
  if (verse) return 'verse';
  const verseLike = line.text.length <= MAX_VERSE_LINE_LENGTH && !DIALOGUE_DASH.test(line.text);
  return verseLike ? 'verse' : 'prose';
}
