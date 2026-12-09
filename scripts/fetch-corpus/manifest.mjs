import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { readIfPresent } from './files.mjs';

export const MANIFEST_FILE = 'manifest.json';
export const TEXTS_DIR = 'texts';

/**
 * Vocabulary of a manifest entry. The engine's schema
 * (packages/engine/src/corpus/document.ts) is the authority; this copy lets the
 * script check its own output without building the workspace.
 */
export const GENRES = [
  'poem',
  'long_poem',
  'story',
  'journalism',
  'letter',
  'speech',
  'memoir',
  'study',
];
/** What the persona wrote. Only such a text may be quoted as the persona's words. */
export const ORIGIN_OWN = 'own';
export const ORIGINS = [ORIGIN_OWN, 'testimony', 'interpretation'];
export const DOCUMENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const LICENSE_CC_BY_SA = 'CC BY-SA 4.0';
export const LICENSE_PUBLIC_DOMAIN = 'Public domain (the author died in 1907)';

/** Path of a document's text file, relative to the corpus folder. */
export function textFileOf(id) {
  return `${TEXTS_DIR}/${id}.txt`;
}

/** The manifest of a corpus folder, or `undefined` when the folder has none yet. */
export async function readManifest(corpusDir) {
  const json = await readIfPresent(join(corpusDir, MANIFEST_FILE));
  return json === undefined ? undefined : JSON.parse(json);
}

export async function writeManifest(corpusDir, manifest) {
  await writeFile(join(corpusDir, MANIFEST_FILE), JSON.stringify(manifest, null, 2) + '\n');
}
