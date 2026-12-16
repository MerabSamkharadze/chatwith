import { BookStudy, bookReadingInputTokens } from '../../book-study/book-study.js';
import type { Cast } from '../../book-study/cast.js';
import type { ChapterTask } from '../../book-study/chapter-notes.js';
import type { ModelGateway } from '../../model/model-gateway.js';
import { MODEL_SETTINGS } from '../../model/model-settings.js';
import type { Work } from '../../work/work.js';
import type { Workspace } from '../../workspace.js';
import { count, table } from '../format.js';
import { reportReading, reportReadingEstimate } from './reading-report.js';

export interface BookStudyOptions {
  /** Send the reading as a batch at half the price, to be collected by a later run. */
  batch: boolean;
  /** Read at most this many parts in this run. */
  limit?: number;
  /** Only say how large the remaining reading is. */
  estimate: boolean;
}

/**
 * Takes the study of a book as far as it can go in one run: reads the parts
 * that have no notes, then makes the cast of the book from the notes.
 */
export async function runBookStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  work: Work,
  options: BookStudyOptions,
): Promise<void> {
  const study = new BookStudy(gateway, workspace, work);
  const again = `pnpm engine book-study ${work.id}`;
  if (options.estimate) {
    // An estimate touches nothing, not even a batch that waits to be collected.
    return estimate(gateway, work, (await study.unread()).slice(0, options.limit));
  }

  const progress = await study.batchProgress();
  if (progress) {
    if (!progress.ended) {
      console.log(
        `The batch is still being processed; parts to go: ${progress.processing}. Later: ${again}`,
      );
      return;
    }
    reportReading('Parts collected from the batch', await study.collectReading());
  }

  const allUnread = await study.unread();
  const { parts } = await study.status();
  console.log(`Parts of the book still unread: ${allUnread.length} of ${parts}.`);
  const unread = allUnread.slice(0, options.limit);
  if (unread.length > 0 && options.batch) {
    await study.submitReading(unread);
    console.log(`Parts sent as a batch: ${unread.length}. Collect them later: ${again}`);
    return;
  }
  if (unread.length > 0) reportReading('Parts read', await study.read(unread));

  const remaining = (await study.unread()).length;
  if (remaining > 0) {
    console.log(`Parts still unread: ${remaining}. Continue: ${again}`);
    return;
  }
  const { cast } = await study.status();
  if (cast !== 'current') {
    console.log(
      cast === 'stale'
        ? 'The notes have changed since the cast was made: making it again.'
        : 'Making the cast of the book.',
    );
    await study.writeCast();
  }
  showCast((await study.finished()).cast);
  console.log(
    `\nTo talk to a character, describe it in personas/<id>/persona.json with "kind": "character", "workId": "${work.id}" and its "castId" from the list above (packages/engine/CLAUDE.md says how), then:\n  pnpm engine study <id>`,
  );
}

/** Says how far the study of a book has come, and shows its cast once it is made. */
export async function showBookStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  work: Work,
): Promise<void> {
  const study = new BookStudy(gateway, workspace, work);
  const { unread, parts, batchPending, cast } = await study.status();
  const batch = batchPending ? ' A batch waits to be collected.' : '';
  console.log(
    `\nStudy: ${count(parts - unread)} of ${count(parts)} parts read; cast ${cast}.${batch}`,
  );
  if (cast === 'current') showCast((await study.finished()).cast);
}

/** Shows the people of a book, those the notes say most about first. */
export function showCast(cast: Cast): void {
  const rows = cast.characters
    .toSorted((first, second) => weight(second) - weight(first))
    .map(({ id, name, chapters, lines, observations }) => [
      id,
      name,
      count(chapters),
      count(lines),
      count(observations),
    ]);
  console.log(table([['castId', 'name', 'chapters', 'lines', 'observations'], ...rows]));
}

function weight({ lines, observations }: Cast['characters'][number]): number {
  return lines + observations;
}

/** Says how large the reading of the given parts is, without reading them. */
async function estimate(
  gateway: ModelGateway,
  work: Work,
  unread: readonly ChapterTask[],
): Promise<void> {
  if (unread.length === 0) {
    console.log('Nothing is left to read.');
    return;
  }
  const inputTokens = await bookReadingInputTokens(gateway, work, unread);
  reportReadingEstimate(unread.length, inputTokens, MODEL_SETTINGS.bookNotes.model);
}
