import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson } from '../files.js';
import { quotationStandsIn, type PassageSource } from './quotations.js';
import { containsPassage, countWords, normalizeForMatching } from './text.js';
import { corpusManifestSchema, firstYear, type CorpusDocument } from './document.js';

export const CORPUS_MANIFEST_FILE = 'manifest.json';

/** The source material of one persona. */
export class Corpus implements PassageSource {
  readonly #byId: ReadonlyMap<string, CorpusDocument>;
  /** Everything the persona wrote, in the form used for matching; made on first use. */
  #ownText: string | undefined;

  constructor(
    readonly personaId: string,
    readonly documents: readonly CorpusDocument[],
  ) {
    const byId = new Map<string, CorpusDocument>();
    for (const document of documents) {
      if (byId.has(document.id)) throw new Error(`Duplicate document id: ${document.id}`);
      byId.set(document.id, document);
    }
    this.#byId = byId;
  }

  find(documentId: string): CorpusDocument | undefined {
    return this.#byId.get(documentId);
  }

  get(documentId: string): CorpusDocument {
    const document = this.find(documentId);
    if (!document) throw new Error(`Unknown document: ${documentId}`);
    return document;
  }

  /** Documents written by the persona. */
  get ownDocuments(): CorpusDocument[] {
    return this.documents.filter((document) => document.origin === 'own');
  }

  /** The documents from the earliest to the latest; those of one year keep their order. */
  get documentsByYear(): CorpusDocument[] {
    return this.documents.toSorted((first, second) => firstYear(first) - firstYear(second));
  }

  /**
   * Whether the persona wrote these very words somewhere in the corpus. Only
   * the persona's own texts count: words of a witness are not the persona's.
   */
  hasPassage(passage: string): boolean {
    return containsPassage(this.#matchingOwnText(), passage);
  }

  /** Whether a quotation stands in one of the persona's own texts. */
  hasQuotation(quotation: string): boolean {
    return quotationStandsIn(this.#matchingOwnText(), quotation);
  }

  /** The titles of every document, which a reply may name. */
  get titles(): string[] {
    return this.documents.map((document) => document.title);
  }

  /** One line for each of the persona's own texts, in the form used for matching. */
  #matchingOwnText(): string {
    this.#ownText ??= this.ownDocuments
      .map((document) => normalizeForMatching(document.text))
      .join('\n');
    return this.#ownText;
  }

  /** Number of words the persona wrote. */
  get ownWordCount(): number {
    return this.ownDocuments.reduce((total, document) => total + countWords(document.text), 0);
  }

  /** Changes whenever any document or its metadata changes. */
  get fingerprint(): string {
    const hash = createHash('sha256');
    for (const document of this.documents) {
      const { text, ...entry } = document;
      hash.update(JSON.stringify(entry)).update(text);
    }
    return hash.digest('hex');
  }
}

/** Reads the manifest of a corpus folder and the text of every document it lists. */
export async function loadCorpus(corpusDir: string): Promise<Corpus> {
  const manifest = await readJson(join(corpusDir, CORPUS_MANIFEST_FILE), corpusManifestSchema);
  const documents = await Promise.all(
    manifest.documents.map(async (entry) => ({
      ...entry,
      text: await readFile(join(corpusDir, entry.file), 'utf8'),
    })),
  );
  return new Corpus(manifest.personaId, documents);
}
