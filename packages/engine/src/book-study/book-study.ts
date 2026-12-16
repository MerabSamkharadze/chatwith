import { createHash } from 'node:crypto';
import { mapWithLimit } from '../concurrency.js';
import {
  complete,
  readStructured,
  type BatchProgress,
  type ModelGateway,
} from '../model/model-gateway.js';
import {
  batchProgressOf,
  collectParts,
  readParts,
  REQUESTS_AT_A_TIME,
  submitParts,
  type PartReading,
  type ReadingResult,
} from '../study/part-reading.js';
import type { Work } from '../work/work.js';
import { workPaths } from '../work/work-paths.js';
import type { Workspace } from '../workspace.js';
import { BookStudyFiles } from './book-study-files.js';
import { castOutputSchema, castRequest, notesFingerprint, toCast, type Cast } from './cast.js';
import {
  chapterReadingFingerprint,
  chapterReadingRequest,
  chapterReadingSchema,
  checkChapterReading,
  planChapterReading,
  type ChapterNotes,
  type ChapterTask,
} from './chapter-notes.js';

/** How far the study of a book has come. */
export interface BookStudyStatus {
  /** Parts of the book without notes from the reading as it is asked now. */
  unread: number;
  /** All the parts of the book. */
  parts: number;
  /** Whether a batch of reading requests is waiting to be collected. */
  batchPending: boolean;
  /** Whether the cast is there, and was made from the notes as they are. */
  cast: 'missing' | 'stale' | 'current';
}

/** A finished study of a book: what every character of it is built from. */
export interface FinishedBookStudy {
  /** The notes on every part, in the order of reading. */
  notes: ChapterNotes[];
  cast: Cast;
  /** Marks the notes and the cast; a build of a character is taken up again only while it is unchanged. */
  fingerprint: string;
}

/**
 * The study of a book, which all its characters share. Every part of every
 * chapter is read once into notes on what happens, who appears, what the part
 * shows about each of them and how they speak; from the names in the notes
 * comes the cast. A character is then built from the notes on them, without
 * reading the book again.
 *
 * Notes are kept with the book and stay valid while the part and the way it is
 * asked for stay the same, so a study can be stopped and taken up again, and a
 * changed chapter is the only one read anew.
 */
export class BookStudy {
  readonly #files: BookStudyFiles;
  readonly #reading: PartReading<ChapterTask>;

  constructor(
    private readonly gateway: ModelGateway,
    workspace: Workspace,
    readonly work: Work,
  ) {
    const files = new BookStudyFiles(workPaths(workspace, work.id).studyDir);
    this.#files = files;
    this.#reading = {
      purpose: 'book.notes',
      locate: ({ chapter, part }) => ({ textId: chapter.id, part }),
      request: (task) => chapterReadingRequest(work, task),
      keep: async (task, reply) => {
        const output = readStructured(reply, chapterReadingSchema);
        const notes = checkChapterReading(work, task, output);
        await files.writeNotes(notes);
        return notes.dropped;
      },
      batch: files,
    };
  }

  async status(): Promise<BookStudyStatus> {
    const planned = planChapterReading(this.work);
    const [current, batch, cast] = await Promise.all([
      this.#currentNotes(planned),
      this.#files.readPendingBatch(),
      this.#files.readCast(),
    ]);
    const notes = current.filter((item) => item !== null);
    return {
      unread: planned.length - notes.length,
      parts: planned.length,
      batchPending: batch !== null,
      cast: castState(cast, notes.length === planned.length ? notes : null),
    };
  }

  /** The parts of the book that have no notes from the reading as it is asked now. */
  async unread(): Promise<ChapterTask[]> {
    const planned = planChapterReading(this.work);
    const current = await this.#currentNotes(planned);
    return planned.filter((_, index) => current[index] === null);
  }

  /** Reads the given parts now, a few at a time. */
  read(tasks: readonly ChapterTask[]): Promise<ReadingResult> {
    return readParts(this.gateway, this.#reading, tasks);
  }

  /** Sends the given parts as one batch, at half the price; the notes are collected later. */
  submitReading(tasks: readonly ChapterTask[]): Promise<string> {
    return submitParts(this.gateway, this.#reading, tasks);
  }

  /** How far the batch of reading requests has come; `null` when none is waiting. */
  batchProgress(): Promise<BatchProgress | null> {
    return batchProgressOf(this.gateway, this.#reading);
  }

  /** Writes the notes of a batch that has ended. Parts that failed stay unread. */
  collectReading(): Promise<ReadingResult> {
    return collectParts(this.gateway, this.#reading, planChapterReading(this.work));
  }

  /** Makes the cast of the book from the notes on every part. */
  async writeCast(): Promise<Cast> {
    const notes = await this.#finishedNotes();
    const reply = await complete(this.gateway, castRequest(this.work, notes));
    const cast = toCast(notes, readStructured(reply, castOutputSchema));
    await this.#files.writeCast(cast);
    return cast;
  }

  /** The notes and the cast; fails while parts are unread or the cast is not made from these notes. */
  async finished(): Promise<FinishedBookStudy> {
    const [notes, cast] = await Promise.all([this.#finishedNotes(), this.#files.readCast()]);
    if (castState(cast, notes) !== 'current' || cast === null) {
      throw new Error(`The cast of ${this.work.id} is not made from its notes yet: run book-study`);
    }
    const fingerprint = createHash('sha256')
      .update(cast.madeFrom)
      .update(JSON.stringify(cast.characters))
      .digest('hex');
    return { notes, cast, fingerprint };
  }

  /** The notes on the whole book in the order of reading; fails while parts are unread. */
  async #finishedNotes(): Promise<ChapterNotes[]> {
    const current = await this.#currentNotes(planChapterReading(this.work));
    const notes = current.filter((item) => item !== null);
    if (notes.length < current.length) {
      const unread = current.length - notes.length;
      throw new Error(`${unread} parts of ${this.work.id} have not been read yet: run book-study`);
    }
    return notes;
  }

  /** For every part, its notes when they come from the reading as it is asked now; `null` otherwise. */
  #currentNotes(planned: readonly ChapterTask[]): Promise<(ChapterNotes | null)[]> {
    return Promise.all(
      planned.map(async (task) => {
        const notes = await this.#files.readNotes(task.chapter.id, task.part);
        const current = notes?.fingerprint === chapterReadingFingerprint(this.work, task);
        return current ? notes : null;
      }),
    );
  }
}

/** Size of the input of reading the given parts, in tokens. Costs nothing. */
export async function bookReadingInputTokens(
  gateway: ModelGateway,
  work: Work,
  tasks: readonly ChapterTask[],
): Promise<number> {
  const counts = await mapWithLimit(tasks, REQUESTS_AT_A_TIME, (task) =>
    gateway.countInputTokens(chapterReadingRequest(work, task)),
  );
  return counts.reduce((total, count) => total + count, 0);
}

/** Whether a cast was made from the given notes; with no notes given, it cannot be current. */
function castState(
  cast: Cast | null,
  notes: readonly ChapterNotes[] | null,
): BookStudyStatus['cast'] {
  if (cast === null) return 'missing';
  return notes !== null && cast.madeFrom === notesFingerprint(notes) ? 'current' : 'stale';
}
