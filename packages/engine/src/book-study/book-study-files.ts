import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { readJsonIfPresent, writeJson } from '../files.js';
import {
  pendingBatchSchema,
  type PendingBatch,
  type PendingBatchFile,
} from '../study/part-reading.js';
import { castSchema, type Cast } from './cast.js';
import { chapterNotesSchema, type ChapterNotes } from './chapter-notes.js';

/** The files of the study of a book: notes on every part, a batch waiting to be collected, the cast. */
export class BookStudyFiles implements PendingBatchFile {
  readonly #notesDir: string;
  readonly #pendingBatchFile: string;
  readonly #castFile: string;

  constructor(studyDir: string) {
    this.#notesDir = join(studyDir, 'notes');
    this.#pendingBatchFile = join(studyDir, 'notes-batch.json');
    this.#castFile = join(studyDir, 'cast.json');
  }

  /** The notes on a part, or `null` when it has none. */
  readNotes(chapterId: string, part: number): Promise<ChapterNotes | null> {
    return readJsonIfPresent(this.#notesFile(chapterId, part), chapterNotesSchema);
  }

  writeNotes(notes: ChapterNotes): Promise<void> {
    return writeJson(this.#notesFile(notes.chapterId, notes.part), notes);
  }

  readPendingBatch(): Promise<PendingBatch | null> {
    return readJsonIfPresent(this.#pendingBatchFile, pendingBatchSchema);
  }

  writePendingBatch(batch: PendingBatch): Promise<void> {
    return writeJson(this.#pendingBatchFile, batch);
  }

  clearPendingBatch(): Promise<void> {
    return rm(this.#pendingBatchFile, { force: true });
  }

  readCast(): Promise<Cast | null> {
    return readJsonIfPresent(this.#castFile, castSchema);
  }

  writeCast(cast: Cast): Promise<void> {
    return writeJson(this.#castFile, cast);
  }

  #notesFile(chapterId: string, part: number): string {
    return join(this.#notesDir, `${chapterId}.${part}.json`);
  }
}
