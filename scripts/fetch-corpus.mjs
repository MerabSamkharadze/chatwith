/**
 * Builds the corpus of Ilia Chavchavadze from its sources. Run it from the
 * repository root with the corpus folder as the argument:
 *
 *   node scripts/fetch-corpus.mjs corpus/ilia               download what is missing, then build
 *   node scripts/fetch-corpus.mjs corpus/ilia --offline     build from the downloaded files only
 *   node scripts/fetch-corpus.mjs corpus/ilia --check       check the manifest and the texts
 *   node scripts/fetch-corpus.mjs corpus/ilia --discover    Wikisource pages the list leaves out
 *   node scripts/fetch-corpus.mjs corpus/ilia --contents 5  sections of a downloaded volume
 *
 * A build keeps the downloaded files in `raw/`, writes `texts/<id>.txt` and
 * `manifest.json`, and ends with the check. The works are listed in
 * `fetch-corpus/ilia-works.mjs`. A document of the manifest that the list
 * does not produce is taken to be added by hand and is kept.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import * as edition from './fetch-corpus/academic-edition.mjs';
import { checkCorpus } from './fetch-corpus/check.mjs';
import { PoliteClient } from './fetch-corpus/http.mjs';
import {
  EDITION_WORKS,
  PERSONA_ID,
  WIKIPEDIA_ARTICLES,
  WIKISOURCE_AUTHOR_PAGE,
  WIKISOURCE_CATEGORIES,
  WIKISOURCE_NOT_TAKEN,
  WIKISOURCE_WORKS,
} from './fetch-corpus/ilia-works.mjs';
import {
  ORIGIN_OWN,
  TEXTS_DIR,
  readManifest,
  textFileOf,
  writeManifest,
} from './fetch-corpus/manifest.mjs';
import { RawStore } from './fetch-corpus/raw-store.mjs';
import { countWords } from './fetch-corpus/text.mjs';
import * as wikipedia from './fetch-corpus/wikipedia.mjs';
import * as wikisource from './fetch-corpus/wikisource.mjs';

const RAW_DIR = 'raw';
const USAGE =
  'Usage: node scripts/fetch-corpus.mjs <corpus folder> ' +
  '[--offline | --check | --discover | --contents <volume>]';
const OPTIONS = {
  offline: { type: 'boolean', default: false },
  check: { type: 'boolean', default: false },
  discover: { type: 'boolean', default: false },
  contents: { type: 'string' },
};
/** The period of a work is the one the list gives, not one read from the source. */
const DATED_BY_LIST = 'listed';
const WHITESPACE_RUN = /\s+/g;

async function main() {
  const { values, positionals } = parseArgs({ options: OPTIONS, allowPositionals: true });
  if (positionals.length !== 1) throw new Error(USAGE);
  const [corpusDir] = positionals;
  if (basename(resolve(corpusDir)) !== PERSONA_ID) {
    throw new Error(`The corpus folder of this persona is named “${PERSONA_ID}”`);
  }
  if (values.check) return reportCheck(corpusDir);

  const store = await RawStore.open(join(corpusDir, RAW_DIR));
  if (values.contents !== undefined) return listContents(store, values.contents);
  const client = new PoliteClient();
  if (values.discover) return discover(client);

  if (!values.offline) await download(store, client);
  const documents = await buildDocuments(store);
  const addedByHand = await writeCorpus(corpusDir, documents);
  reportBuild(documents, addedByHand);
  return reportCheck(corpusDir);
}

/** Downloads every source file of the list that the raw store does not hold yet. */
async function download(store, client) {
  await wikisource.downloadPages(WIKISOURCE_WORKS, store, client);
  await edition.downloadVolumes(
    EDITION_WORKS.map((work) => work.volume),
    store,
    client,
  );
  await wikipedia.downloadArticles(WIKIPEDIA_ARTICLES, store, client);
}

/**
 * The documents of the list, built from the downloaded files. Each has its
 * manifest entry, its text and, for the report, what its period rests on and
 * where its text was cut from the editors' notes.
 */
async function buildDocuments(store) {
  return [
    ...(await buildWikisourceWorks(store)),
    ...(await buildEditionWorks(store)),
    ...(await buildWikipediaArticles(store)),
  ];
}

async function buildWikisourceWorks(store) {
  const documents = [];
  for (const work of WIKISOURCE_WORKS) {
    const { content, retrievedOn } = await store.read(wikisource.rawNameOf(work));
    documents.push({
      entry: entryOf(work, {
        title: work.title ?? work.page,
        period: work.period,
        source: wikisource.sourceOf(work, retrievedOn),
      }),
      text: wikisource.cleanWikitext(content, work),
      dated: DATED_BY_LIST,
    });
  }
  return documents;
}

async function buildEditionWorks(store) {
  const volumes = new Map();
  const documents = [];
  for (const work of EDITION_WORKS) {
    if (!volumes.has(work.volume)) {
      const { content, retrievedOn } = await store.read(edition.rawNameOf(work.volume));
      volumes.set(work.volume, { sections: edition.readSections(content), retrievedOn });
    }
    const { sections, retrievedOn } = volumes.get(work.volume);
    const section = sections.get(work.section);
    if (section === undefined) {
      throw new Error(`${work.id}: volume ${work.volume} has no section ${work.section}`);
    }
    const { text, notesHeading, dating } = edition.extractWork(section, work);
    const period = work.period ?? dating?.year;
    if (period === undefined) {
      throw new Error(`${work.id}: the edition does not date the text; give the list a period`);
    }
    documents.push({
      entry: entryOf(work, {
        title: work.title ?? section.title,
        period,
        source: edition.sourceOf(work, retrievedOn),
      }),
      text,
      dated: work.period === undefined ? dating.basis : DATED_BY_LIST,
      notesFrom: notesHeading.replace(WHITESPACE_RUN, ' '),
    });
  }
  return documents;
}

async function buildWikipediaArticles(store) {
  const documents = [];
  for (const article of WIKIPEDIA_ARTICLES) {
    const { content, retrievedOn } = await store.read(wikipedia.rawNameOf(article));
    const { text, revisedIn } = wikipedia.readArticle(content);
    documents.push({
      entry: entryOf(article, {
        title: article.title,
        period: revisedIn,
        source: wikipedia.sourceOf(article, retrievedOn),
      }),
      text,
      dated: 'revised',
    });
  }
  return documents;
}

/**
 * A manifest entry, with its keys in the order of the engine's schema. A work
 * of the list is the persona's own unless it names another origin and author;
 * `author` is left out of the file when there is none.
 */
function entryOf(work, { title, period, source }) {
  const { id, genre, origin = ORIGIN_OWN, author } = work;
  return { id, title, genre, origin, author, period, file: textFileOf(id), source };
}

/**
 * Writes the texts and the manifest. Returns the documents of the earlier
 * manifest that the list does not produce: they were added by hand and stay.
 */
async function writeCorpus(corpusDir, documents) {
  await mkdir(join(corpusDir, TEXTS_DIR), { recursive: true });
  for (const { entry, text } of documents) {
    await writeFile(join(corpusDir, entry.file), text);
  }
  const built = new Set(documents.map(({ entry }) => entry.id));
  const earlier = (await readManifest(corpusDir))?.documents ?? [];
  const addedByHand = earlier.filter((entry) => !built.has(entry.id));
  await writeManifest(corpusDir, {
    personaId: PERSONA_ID,
    documents: [...documents.map(({ entry }) => entry), ...addedByHand],
  });
  return addedByHand;
}

/** Prints every built document, then the totals by origin and by genre. */
function reportBuild(documents, addedByHand) {
  console.table(
    documents.map(({ entry, text, dated, notesFrom }) => ({
      id: entry.id,
      genre: entry.genre,
      period: entry.period,
      dated,
      characters: text.length,
      words: countWords(text),
      notesFrom,
    })),
  );
  console.table(tally(documents, 'origin'));
  console.table(tally(documents, 'genre'));
  if (addedByHand.length > 0) {
    console.log(`Kept as added by hand: ${addedByHand.map((entry) => entry.id).join(', ')}`);
  }
}

/** Documents and characters for every value of a field of the manifest entry. */
function tally(documents, field) {
  const totals = {};
  for (const { entry, text } of documents) {
    const total = (totals[entry[field]] ??= { documents: 0, characters: 0 });
    total.documents += 1;
    total.characters += text.length;
  }
  return totals;
}

async function reportCheck(corpusDir) {
  const { documents, problems } = await checkCorpus(corpusDir);
  if (problems.length === 0) {
    console.log(`Checked ${documents} documents: no problems.`);
    return;
  }
  console.error(problems.join('\n'));
  process.exitCode = 1;
}

/** Prints the pages Wikisource lists for the author that the list neither takes nor rules out. */
async function discover(client) {
  const listed = await wikisource.listWorkPages(
    WIKISOURCE_AUTHOR_PAGE,
    WIKISOURCE_CATEGORIES,
    client,
  );
  const known = new Set([
    ...WIKISOURCE_WORKS.map((work) => work.page),
    ...Object.keys(WIKISOURCE_NOT_TAKEN),
  ]);
  const unknown = [...listed]
    .filter((title) => !known.has(title))
    .sort((first, second) => first.localeCompare(second));
  console.log(
    unknown.length === 0
      ? `Wikisource lists ${listed.size} pages; the list of works knows them all.`
      : unknown.join('\n'),
  );
}

/** Prints the number and the title of every section of a downloaded volume of the edition. */
async function listContents(store, volume) {
  const { content } = await store.read(edition.rawNameOf(volume));
  for (const section of edition.readSections(content).values()) {
    console.log(`${section.number}  ${section.title}`);
  }
}

await main();
