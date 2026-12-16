import type { PersonaMessage, ReplySource } from '@marginalia/contract';
import { z } from 'zod';
import type { Corpus } from '../corpus/corpus.js';
import { ModelOutputIncompleteError } from '../model/model-error.js';
import { readStructured, type ModelReply } from '../model/model-gateway.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import type { Work } from '../work/work.js';

/**
 * Length of a reply, in words: a question is usually answered in `fewest` to `usual`, as a
 * person writes back in a conversation; only a long letter or a question that cannot be
 * answered shortly gets more, up to about `most`.
 */
export const REPLY_WORDS = { fewest: 40, usual: 100, most: 150 } as const;

/**
 * The longest run of a book's own words a reply may carry, in words: a character quotes
 * the book briefly and never copies it out, since the books of a catalogue are not all free.
 */
export const MAX_QUOTED_WORDS = 40;

/** How many next questions are offered to the reader after a reply. */
export const MAX_FOLLOW_UPS = 3;

/** Name of the field that holds the persona's words in the model's output. */
export const REPLY_FIELD = 'reply';

/** Name of the field that names what a reply rests on, for each kind of source. */
export const SOURCE_FIELD = {
  writing: 'source_document_id',
  chapter: 'source_chapter_id',
} as const;

/**
 * The shape of a reply that may rest on a writing of a person from history. The
 * reply comes first so that it can be shown while the rest is still being written.
 */
export function writingReplyFormat(corpus: Corpus) {
  const sourceIds = corpus.ownDocuments.map((document) => document.id);
  return z.object({
    [REPLY_FIELD]: z.string(),
    [SOURCE_FIELD.writing]: sourceIds.length > 0 ? z.enum(sourceIds).nullable() : z.null(),
    source_note: z.string().nullable(),
    follow_ups: z.array(z.string()),
  });
}

/** The shape of a reply of a character, which may rest on a chapter of the book. */
export function chapterReplyFormat(work: Work) {
  return z.object({
    [REPLY_FIELD]: z.string(),
    [SOURCE_FIELD.chapter]: z.enum(work.chapters.map((chapter) => chapter.id)).nullable(),
    source_note: z.string().nullable(),
    follow_ups: z.array(z.string()),
  });
}

export type WritingReplyOutput = z.infer<ReturnType<typeof writingReplyFormat>>;
export type ChapterReplyOutput = z.infer<ReturnType<typeof chapterReplyFormat>>;

/** What a reply adds to a persona's message besides identity and time. */
export type ReplyContent = Pick<PersonaMessage, 'text' | 'source' | 'followUps'>;

/** The shape a persona's replies are asked in, and how a finished one is read. */
export interface ReplyShape {
  format: z.ZodType;
  read(reply: ModelReply): ReplyContent;
}

export function replyShapeOf(persona: ReadyPersonaSnapshot): ReplyShape {
  if (persona.kind === 'historical') {
    const format = writingReplyFormat(persona.corpus);
    return {
      format,
      read: (reply) => {
        const output = readStructured(reply, format);
        return toContent(output, writingSource(output, persona.corpus));
      },
    };
  }
  const format = chapterReplyFormat(persona.work);
  return {
    format,
    read: (reply) => {
      const output = readStructured(reply, format);
      return toContent(output, chapterSource(output, persona.work));
    },
  };
}

function toContent(
  output: WritingReplyOutput | ChapterReplyOutput,
  source: ReplySource | null,
): ReplyContent {
  const text = output[REPLY_FIELD].trim();
  if (text.length === 0) throw new ModelOutputIncompleteError('The reply is empty');
  return {
    text,
    source,
    followUps: output.follow_ups
      .map((question) => question.trim())
      .filter((question) => question.length > 0)
      .slice(0, MAX_FOLLOW_UPS),
  };
}

function writingSource(output: WritingReplyOutput, corpus: Corpus): ReplySource | null {
  const documentId = output[SOURCE_FIELD.writing];
  if (documentId === null) return null;
  const { id, title, genre, period } = corpus.get(documentId);
  return { documentId: id, title, genre, period, note: noteOf(output) };
}

function chapterSource(output: ChapterReplyOutput, work: Work): ReplySource | null {
  const chapterId = output[SOURCE_FIELD.chapter];
  if (chapterId === null) return null;
  const { id, title } = work.get(chapterId);
  return { chapterId: id, title, note: noteOf(output) };
}

function noteOf(output: WritingReplyOutput | ChapterReplyOutput): string {
  return output.source_note?.trim() ?? '';
}
