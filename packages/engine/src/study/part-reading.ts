import { z } from 'zod';
import { mapWithLimit } from '../concurrency.js';
import { ModelError } from '../model/model-error.js';
import {
  complete,
  type BatchProgress,
  type ModelGateway,
  type ModelReply,
} from '../model/model-gateway.js';
import type { ModelRequest } from '../model/model-request.js';

/** How many requests run at a time when they are not sent as a batch. */
export const REQUESTS_AT_A_TIME = 4;

/** Which part of which text a request reads. */
export interface PartLocation {
  /** A document of a corpus, or a chapter of a book. */
  textId: string;
  /** Position of the part within its text, counted from 1. */
  part: number;
}

/** A part that could not be read. */
export interface ReadingFailure extends PartLocation {
  reason: string;
}

export interface ReadingResult {
  /** Parts whose notes were written. */
  read: number;
  /** Quotations the model returned that are not in the texts; they were left out of the notes. */
  dropped: number;
  failures: ReadingFailure[];
}

export const pendingBatchSchema = z.object({
  batchId: z.string(),
  /** Which part of which text each request of the batch reads. */
  requests: z.array(
    z.object({ id: z.string(), textId: z.string(), part: z.number().int().positive() }),
  ),
});
export type PendingBatch = z.infer<typeof pendingBatchSchema>;

/** Where a batch of reading requests is named until its results are collected. */
export interface PendingBatchFile {
  readPendingBatch(): Promise<PendingBatch | null>;
  writePendingBatch(batch: PendingBatch): Promise<void>;
  clearPendingBatch(): Promise<void>;
}

/** One kind of reading: how a part is asked for, and how what comes back is kept. */
export interface PartReading<Task> {
  /** What the requests are for; names their entries in the usage ledger. */
  purpose: string;
  locate(task: Task): PartLocation;
  request(task: Task): ModelRequest;
  /** Checks a reply and keeps its notes; gives how many quotations were left out as not in the text. */
  keep(task: Task, reply: ModelReply): Promise<number>;
  batch: PendingBatchFile;
}

/** Reads the given parts now, a few at a time. */
export async function readParts<Task>(
  gateway: ModelGateway,
  reading: PartReading<Task>,
  tasks: readonly Task[],
): Promise<ReadingResult> {
  const outcomes = await mapWithLimit(tasks, REQUESTS_AT_A_TIME, async (task) => {
    try {
      return await keepReply(reading, task, await complete(gateway, reading.request(task)));
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      return failure(reading, task, error);
    }
  });
  return summarize(outcomes);
}

/** Sends the given parts as one batch, at half the price; the notes are collected later. */
export async function submitParts<Task>(
  gateway: ModelGateway,
  reading: PartReading<Task>,
  tasks: readonly Task[],
): Promise<string> {
  const requests = tasks.map((task, index) => ({
    id: `part-${index + 1}`,
    ...reading.locate(task),
    request: reading.request(task),
  }));
  const batchId = await gateway.submitBatch(requests);
  await reading.batch.writePendingBatch({
    batchId,
    requests: requests.map(({ id, textId, part }) => ({ id, textId, part })),
  });
  return batchId;
}

/** How far the batch of a reading has come; `null` when none is waiting. */
export async function batchProgressOf<Task>(
  gateway: ModelGateway,
  reading: PartReading<Task>,
): Promise<BatchProgress | null> {
  const batch = await reading.batch.readPendingBatch();
  return batch && gateway.batchProgress(batch.batchId);
}

/**
 * Keeps the notes of a batch that has ended. `planned` are all the parts the
 * reading may hold; parts that failed stay unread.
 */
export async function collectParts<Task>(
  gateway: ModelGateway,
  reading: PartReading<Task>,
  planned: readonly Task[],
): Promise<ReadingResult> {
  const batch = await reading.batch.readPendingBatch();
  if (!batch) throw new Error('There is no batch to collect');
  const outcomes: ReadingOutcome[] = [];
  for await (const outcome of gateway.batchResults(batch.batchId, reading.purpose)) {
    const sent = batch.requests.find((request) => request.id === outcome.id);
    const task = planned.find((candidate) => {
      const { textId, part } = reading.locate(candidate);
      return textId === sent?.textId && part === sent.part;
    });
    if (task === undefined) throw new Error(`Batch ${batch.batchId} answered an unknown request`);
    if ('error' in outcome) {
      outcomes.push(failure(reading, task, outcome.error));
      continue;
    }
    try {
      outcomes.push(await keepReply(reading, task, outcome.reply));
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      outcomes.push(failure(reading, task, error));
    }
  }
  await reading.batch.clearPendingBatch();
  return summarize(outcomes);
}

type ReadingOutcome = { dropped: number } | ReadingFailure;

async function keepReply<Task>(
  reading: PartReading<Task>,
  task: Task,
  reply: ModelReply,
): Promise<ReadingOutcome> {
  return { dropped: await reading.keep(task, reply) };
}

function failure<Task>(reading: PartReading<Task>, task: Task, error: ModelError): ReadingFailure {
  return { ...reading.locate(task), reason: error.message };
}

function summarize(outcomes: readonly ReadingOutcome[]): ReadingResult {
  const failures = outcomes.filter((outcome) => 'reason' in outcome);
  const kept = outcomes.filter((outcome) => 'dropped' in outcome);
  return {
    read: kept.length,
    dropped: kept.reduce((total, outcome) => total + outcome.dropped, 0),
    failures,
  };
}
