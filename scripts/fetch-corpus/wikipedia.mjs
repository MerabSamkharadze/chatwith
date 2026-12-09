import { LICENSE_CC_BY_SA } from './manifest.mjs';
import { fetchPages, pageUrl } from './mediawiki.mjs';
import { composeText } from './text.mjs';

/**
 * Georgian Wikipedia: an article as plain text. It is later commentary, kept
 * apart from the author's own writing, and published under CC BY-SA.
 */

const HOST = 'ka.wikipedia.org';
const SOURCE_NAME = 'ვიკიპედია — ქართული Wikipedia (მონაწილეთა სტატია)';
const SECTION_HEADING = /^(=+)\s*(.*?)\s*\1$/;
/** Sections that list sources and links, not prose: the article is cut at the first of them. */
const LIST_SECTIONS = new Set(['იხილეთ აგრეთვე', 'ლიტერატურა', 'რესურსები ინტერნეტში', 'სქოლიო']);
const YEAR_LENGTH = 'YYYY'.length;

export function rawNameOf(article) {
  return `wikipedia/${article.id}.json`;
}

export function sourceOf(article, retrievedOn) {
  return {
    name: SOURCE_NAME,
    url: pageUrl(HOST, article.page),
    license: LICENSE_CC_BY_SA,
    retrievedOn,
  };
}

/** Stores the plain-text extract of every article that is not in the raw store yet. */
export async function downloadArticles(articles, store, client) {
  const missing = articles.filter((article) => !store.has(rawNameOf(article)));
  const pages = await fetchPages(
    client,
    HOST,
    missing.map((article) => article.page),
    { prop: 'extracts|revisions', explaintext: '1', exsectionformat: 'wiki', rvprop: 'timestamp' },
  );
  for (const article of missing) {
    const page = pages.get(article.page);
    if (page?.extract === undefined) throw new Error(`Wikipedia has no page “${article.page}”`);
    await store.put(rawNameOf(article), JSON.stringify(page, null, 2) + '\n');
  }
}

/** The prose of a stored article and the year of the revision it was taken from. */
export function readArticle(stored) {
  const page = JSON.parse(stored);
  const paragraphs = [];
  for (const line of page.extract.split('\n')) {
    const heading = SECTION_HEADING.exec(line.trim())?.[2];
    if (heading !== undefined && LIST_SECTIONS.has(heading)) break;
    paragraphs.push(heading ?? line);
  }
  return {
    text: composeText(paragraphs),
    revisedIn: page.revisions[0].timestamp.slice(0, YEAR_LENGTH),
  };
}
