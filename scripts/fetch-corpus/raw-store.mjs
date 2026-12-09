import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { readIfPresent } from './files.mjs';

const INDEX_FILE = 'index.json';
const ISO_DATE_LENGTH = 'YYYY-MM-DD'.length;

/**
 * Downloaded source files, kept so that cleaning can be repeated without the
 * network. The index records the day each file was retrieved.
 */
export class RawStore {
  #dir;
  #retrievedOn;

  constructor(dir, retrievedOn) {
    this.#dir = dir;
    this.#retrievedOn = retrievedOn;
  }

  static async open(dir) {
    return new RawStore(dir, JSON.parse((await readIfPresent(join(dir, INDEX_FILE))) ?? '{}'));
  }

  has(name) {
    return name in this.#retrievedOn;
  }

  /** Content of a stored file and the day it was retrieved. */
  async read(name) {
    if (!this.has(name)) {
      throw new Error(`${name} has not been downloaded; run without --offline`);
    }
    const content = await readFile(join(this.#dir, name), 'utf8');
    return { content, retrievedOn: this.#retrievedOn[name] };
  }

  async put(name, content) {
    const file = join(this.#dir, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
    this.#retrievedOn[name] = new Date().toISOString().slice(0, ISO_DATE_LENGTH);
    await writeFile(join(this.#dir, INDEX_FILE), JSON.stringify(this.#retrievedOn, null, 2) + '\n');
  }
}
