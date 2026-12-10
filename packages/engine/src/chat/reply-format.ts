import type { PersonaMessage, ReplySource } from '@marginalia/contract';
import { z } from 'zod';
import type { Corpus } from '../corpus/corpus.js';
import { ModelOutputIncompleteError } from '../model/model-error.js';

/**
 * Length of a reply, in words: a greeting or a small question gets at most `short`, an ordinary
 * letter up to `usual`. Only a question that deserves it gets more.
 */
export const REPLY_WORDS = { short: 50, usual: 180 } as const;

/** How many next questions are offered to the reader after a reply. */
export const MAX_FOLLOW_UPS = 3;

/** Name of the field that holds the persona's words in the model's output. */
export const REPLY_FIELD = 'reply';

/**
 * The shape of the model's output for one reply. The reply comes first so that
 * it can be shown while the rest is still being written.
 */
export function replyFormat(corpus: Corpus) {
  const sourceIds = corpus.ownDocuments.map((document) => document.id);
  return z.object({
    [REPLY_FIELD]: z.string(),
    source_document_id: sourceIds.length > 0 ? z.enum(sourceIds).nullable() : z.null(),
    source_note: z.string().nullable(),
    follow_ups: z.array(z.string()),
  });
}

export type ReplyOutput = z.infer<ReturnType<typeof replyFormat>>;

/** What a reply adds to a persona's message besides identity and time. */
export type ReplyContent = Pick<PersonaMessage, 'text' | 'source' | 'followUps'>;

export function toReplyContent(output: ReplyOutput, corpus: Corpus): ReplyContent {
  const text = output[REPLY_FIELD].trim();
  if (text.length === 0) throw new ModelOutputIncompleteError('The reply is empty');
  return {
    text,
    source: toSource(output, corpus),
    followUps: output.follow_ups
      .map((question) => question.trim())
      .filter((question) => question.length > 0)
      .slice(0, MAX_FOLLOW_UPS),
  };
}

function toSource(output: ReplyOutput, corpus: Corpus): ReplySource | null {
  if (output.source_document_id === null) return null;
  const { id, title, genre, period } = corpus.get(output.source_document_id);
  return { documentId: id, title, genre, period, note: output.source_note?.trim() ?? '' };
}
