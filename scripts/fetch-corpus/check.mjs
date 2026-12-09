import { basename, join, resolve } from 'node:path';

import { listIfPresent, readIfPresent } from './files.mjs';
import {
  DOCUMENT_ID,
  GENRES,
  ORIGINS,
  ORIGIN_OWN,
  TEXTS_DIR,
  readManifest,
  textFileOf,
} from './manifest.mjs';

/** What a cleaned text must not hold, with the words the report uses for it. */
const LEFTOVERS = [
  { name: 'wiki markup', pattern: /\{\{|\}\}|\[\[|\]\]|==/ },
  { name: 'an HTML tag', pattern: /<\/?[a-zA-Z]/ },
  { name: 'a character reference', pattern: /&(?:#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/ },
  { name: 'a carriage return or a tab', pattern: /[\r\t]/ },
  { name: 'a space at the end of a line', pattern: / $/m },
  { name: 'more than one blank line in a row', pattern: /\n{3,}/ },
];

/**
 * Checks a corpus folder: the entries of the manifest against the vocabulary
 * of the engine, and the text file of every document. Returns the number of
 * documents and the problems found, each in a sentence. The engine itself
 * validates the full shape of the manifest when it loads the corpus.
 */
export async function checkCorpus(corpusDir) {
  const manifest = await readManifest(corpusDir);
  if (manifest === undefined) return { documents: 0, problems: ['manifest.json is missing'] };
  const problems = [];
  const folder = basename(resolve(corpusDir));
  if (manifest.personaId !== folder) {
    problems.push(`personaId is “${manifest.personaId}”, but the folder is “${folder}”`);
  }
  const ids = new Set();
  for (const entry of manifest.documents) {
    const found = [...checkEntry(entry), ...(await checkText(corpusDir, entry))];
    if (ids.has(entry.id)) found.push('the id is used more than once');
    ids.add(entry.id);
    problems.push(...found.map((problem) => `${entry.id}: ${problem}`));
  }
  problems.push(...(await findStrayTexts(corpusDir, manifest.documents)));
  return { documents: manifest.documents.length, problems };
}

function checkEntry(entry) {
  const problems = [];
  if (typeof entry.id !== 'string' || !DOCUMENT_ID.test(entry.id)) {
    problems.push('the id is not lowercase Latin letters and digits joined by hyphens');
  }
  if (!GENRES.includes(entry.genre)) problems.push(`unknown genre “${entry.genre}”`);
  if (!ORIGINS.includes(entry.origin)) problems.push(`unknown origin “${entry.origin}”`);
  if ((entry.origin === ORIGIN_OWN) !== (entry.author === undefined)) {
    problems.push(
      'an author is named for every text that is not the persona’s own, and for no other',
    );
  }
  if (entry.file !== textFileOf(entry.id)) {
    problems.push(`the file should be ${textFileOf(entry.id)}`);
  }
  return problems;
}

async function checkText(corpusDir, entry) {
  const text = await readIfPresent(join(corpusDir, textFileOf(entry.id)));
  if (text === undefined) return ['the text file is missing'];
  if (text.trim() === '') return ['the text file is empty'];
  return LEFTOVERS.filter(({ pattern }) => pattern.test(text)).map(
    ({ name }) => `the text holds ${name}`,
  );
}

/** Text files that no document of the manifest points to. */
async function findStrayTexts(corpusDir, documents) {
  const expected = new Set(documents.map((entry) => textFileOf(entry.id)));
  const names = (await listIfPresent(join(corpusDir, TEXTS_DIR))) ?? [];
  return names
    .map((name) => `${TEXTS_DIR}/${name}`)
    .filter((file) => !expected.has(file))
    .map((file) => `${file} is not in the manifest`);
}
