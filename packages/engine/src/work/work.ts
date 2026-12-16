import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { sourceSchema } from '../corpus/document.js';
import { quotationStandsIn, type PassageSource } from '../corpus/quotations.js';
import { containsPassage, countWords, normalizeForMatching } from '../corpus/text.js';
import { readJson } from '../files.js';
import { localizedTextSchema } from '../persona/localized-text.js';
import { SLUG } from '../slug.js';
import type { Workspace } from '../workspace.js';
import { chapterFile, workPaths } from './work-paths.js';

/** What a person writes down about a book whose characters can be talked to. */
export const workDefinitionSchema = z.object({
  id: z.string().regex(SLUG),
  title: localizedTextSchema,
  author: localizedTextSchema,
  /** The year the work was first published. */
  year: z.number().int(),
  /** The language of the text, by its English name. */
  language: z.string().min(1),
  source: sourceSchema,
});
export type WorkDefinition = z.infer<typeof workDefinitionSchema>;

const chapterEntrySchema = z.object({ id: z.string().regex(SLUG), title: z.string().min(1) });
export type ChapterEntry = z.infer<typeof chapterEntrySchema>;

/** The chapters of a work in the order of reading. */
export const chapterListSchema = z.array(chapterEntrySchema).min(1);

/** A chapter together with its text. */
export interface Chapter extends ChapterEntry {
  text: string;
}

/** A book, cut into its chapters. Every character of it is rebuilt from this text. */
export class Work implements PassageSource {
  readonly #byId: ReadonlyMap<string, Chapter>;
  /** The whole book, in the form used for matching; made on first use. */
  #text: string | undefined;

  constructor(
    readonly definition: WorkDefinition,
    readonly chapters: readonly Chapter[],
  ) {
    const byId = new Map<string, Chapter>();
    for (const chapter of chapters) {
      if (byId.has(chapter.id)) throw new Error(`Duplicate chapter id: ${chapter.id}`);
      byId.set(chapter.id, chapter);
    }
    this.#byId = byId;
  }

  get id(): string {
    return this.definition.id;
  }

  find(chapterId: string): Chapter | undefined {
    return this.#byId.get(chapterId);
  }

  get(chapterId: string): Chapter {
    const chapter = this.find(chapterId);
    if (!chapter) throw new Error(`Unknown chapter of ${this.id}: ${chapterId}`);
    return chapter;
  }

  /** Whether these very words stand anywhere in the book. */
  hasPassage(passage: string): boolean {
    return containsPassage(this.#matchingText(), passage);
  }

  /** Whether a quotation stands in one chapter of the book. */
  hasQuotation(quotation: string): boolean {
    return quotationStandsIn(this.#matchingText(), quotation);
  }

  /** The book's title in every language it has one. */
  get titles(): string[] {
    return Object.values(this.definition.title);
  }

  /** One line for each chapter, in the form used for matching. */
  #matchingText(): string {
    this.#text ??= this.chapters.map((chapter) => normalizeForMatching(chapter.text)).join('\n');
    return this.#text;
  }

  get wordCount(): number {
    return this.chapters.reduce((total, chapter) => total + countWords(chapter.text), 0);
  }

  /** Changes whenever the description of the work or any chapter changes. */
  get fingerprint(): string {
    const hash = createHash('sha256').update(JSON.stringify(this.definition));
    for (const { text, ...entry } of this.chapters) {
      hash.update(JSON.stringify(entry)).update(text);
    }
    return hash.digest('hex');
  }
}

/** Reads a work: its description, its list of chapters and the text of every chapter. */
export async function loadWork(workspace: Workspace, workId: string): Promise<Work> {
  const paths = workPaths(workspace, workId);
  const [definition, entries] = await Promise.all([
    readJson(paths.definitionFile, workDefinitionSchema),
    readJson(paths.chaptersFile, chapterListSchema),
  ]);
  if (definition.id !== workId) {
    throw new Error(`${paths.definitionFile} describes "${definition.id}", not "${workId}"`);
  }
  const chapters = await Promise.all(
    entries.map(async (entry) => ({
      ...entry,
      text: await readFile(chapterFile(paths, entry.id), 'utf8'),
    })),
  );
  return new Work(definition, chapters);
}
