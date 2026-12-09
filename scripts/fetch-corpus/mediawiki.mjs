/**
 * Reading a MediaWiki site, such as Wikisource or Wikipedia, through its
 * Action API. Wikimedia asks unauthenticated clients to send one request at a
 * time and to batch titles; the polite client and `titles` batches do that.
 */

/** Titles asked for in one request. */
const TITLES_PER_REQUEST = 20;
const TITLE_SEPARATOR = '|';

/** Address of a page for a reader. */
export function pageUrl(host, title) {
  return `https://${host}/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`;
}

/** Yields every part of the answer to a query: the API splits a long answer and says how to go on. */
export async function* queryAll(client, host, parameters) {
  let continuation = {};
  while (continuation) {
    const search = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      ...parameters,
      ...continuation,
    });
    const data = await client.getJson(`https://${host}/w/api.php?${search}`);
    if (data.error) throw new Error(`${host}: ${data.error.code}: ${data.error.info}`);
    yield data.query;
    continuation = data.continue;
  }
}

/** The pages with the given titles, by title, asked for in batches. */
export async function fetchPages(client, host, titles, parameters) {
  const pages = new Map();
  for (let start = 0; start < titles.length; start += TITLES_PER_REQUEST) {
    const batch = titles.slice(start, start + TITLES_PER_REQUEST).join(TITLE_SEPARATOR);
    for await (const part of queryAll(client, host, { ...parameters, titles: batch })) {
      for (const page of part.pages) mergePage(pages, page);
    }
  }
  return pages;
}

/** A continued answer repeats a page with more of its properties. */
function mergePage(pages, page) {
  pages.set(page.title, { ...pages.get(page.title), ...page });
}
