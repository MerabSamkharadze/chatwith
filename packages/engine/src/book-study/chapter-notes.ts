import { z } from 'zod';
import { containsPassage, normalizeForMatching, splitIntoSegments } from '../corpus/text.js';
import { requestFingerprint, type ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import { EXEMPLAR_REGISTERS } from '../persona/persona-build.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import type { Chapter, Work } from '../work/work.js';
import { CHARACTER_FACET_SCOPE, CHARACTER_FACETS } from './character-facet.js';

/** Longest stretch of a chapter that is read in one go, in characters. */
const SEGMENT_CHARACTERS = 24_000;

/**
 * The most that the notes on one part hold. A part has many characters, so it
 * holds more observations than a part of a person's own writing; the notes are
 * the costly part of a study, so their size is bounded all the same.
 */
const NOTE_LIMITS = { observations: 16, evidenceWords: 40, lines: 12, lineWords: 120 } as const;

/** Who speaks in the evidence of an observation on a character. */
export const CHARACTER_SPEAKERS = ['self', 'narrator', 'other'] as const;

/** Whether a line is said by the character or is a stretch of their telling. */
export const LINE_KINDS = ['speech', 'narration'] as const;

const observationSchema = z.object({
  character: z.string(),
  facet: z.enum(CHARACTER_FACETS),
  claim: z.string(),
  speaker: z.enum(CHARACTER_SPEAKERS),
  evidence: z.string(),
  confidence: z.enum(['firm', 'tentative']),
});
export type CharacterObservation = z.infer<typeof observationSchema>;

const lineSchema = z.object({
  character: z.string(),
  kind: z.enum(LINE_KINDS),
  register: z.enum(EXEMPLAR_REGISTERS),
  text: z.string(),
});
export type CharacterLine = z.infer<typeof lineSchema>;

const castEntrySchema = z.object({ name: z.string(), aliases: z.array(z.string()) });

/** What the model returns after reading one part of a chapter. */
export const chapterReadingSchema = z.object({
  summary: z.string(),
  /** The character who tells the part in the first person, as the book names them. */
  narrator: z.string().nullable(),
  cast: z.array(castEntrySchema),
  observations: z.array(observationSchema),
  lines: z.array(lineSchema),
});
export type ChapterReading = z.infer<typeof chapterReadingSchema>;

/** The checked notes on one part of a chapter, as they are kept with the book. */
export const chapterNotesSchema = chapterReadingSchema.extend({
  chapterId: z.string(),
  /** Position of the part within its chapter, counted from 1. */
  part: z.number().int().positive(),
  parts: z.number().int().positive(),
  /** Quotations the model returned that are not in the text word for word; they were left out. */
  dropped: z.number().int().nonnegative(),
  /** Marks what the model was asked; a part that would be asked the same again need not be read again. */
  fingerprint: z.string(),
});
export type ChapterNotes = z.infer<typeof chapterNotesSchema>;

/** One part of a chapter that is to be read. */
export interface ChapterTask {
  chapter: Chapter;
  part: number;
  parts: number;
  text: string;
}

/** Cuts the chapters of a book into the parts that are read one at a time, in the order of reading. */
export function planChapterReading(work: Work): ChapterTask[] {
  return work.chapters.flatMap((chapter) => {
    const segments = splitIntoSegments(chapter.text, SEGMENT_CHARACTERS);
    return segments.map((text, index) => ({
      chapter,
      part: index + 1,
      parts: segments.length,
      text,
    }));
  });
}

export function chapterReadingRequest(work: Work, task: ChapterTask): ModelRequest {
  const { chapter, part, parts, text } = task;
  return {
    purpose: 'book.notes',
    ...MODEL_SETTINGS.bookNotes,
    system: [{ text: instructions(work) }],
    messages: [
      {
        role: 'user',
        text: element(
          'chapter',
          { id: chapter.id, title: chapter.title, part: `${part} of ${parts}` },
          text,
        ),
      },
    ],
    format: chapterReadingSchema,
  };
}

/** Marks what the model is asked when it reads a part: the instructions, the text and the model. */
export function chapterReadingFingerprint(work: Work, task: ChapterTask): string {
  return requestFingerprint(chapterReadingRequest(work, task));
}

/**
 * The words of the work that the reading is given. Only what does not change
 * with a translation of the title: a change here reads the whole book again.
 */
function instructions(work: Work): string {
  const { title, author, year } = work.definition;
  const facets = CHARACTER_FACETS.map((facet) => `${facet} (${CHARACTER_FACET_SCOPE[facet]})`).join(
    '; ',
  );
  return paragraphs(
    `You are reading ${title.en} (${year}) by ${author.en}, part by part, for Kvali: a place where readers exchange letters with the characters of books. From your notes on every part, each character who matters will later be rebuilt: what they are like, how they speak, what they know, and what happens to them. Your task now is the notes on one part of one chapter.`,
    'Read as an editor who has to be exact: what does this part show about its people, and how does each of them speak?',
    points('What to return:', [
      'summary: three to five sentences on what happens in this part, naming the characters: who does what, where, and what comes to light. It is a map for someone who has to find their way in the book.',
      'narrator: the name of the character who tells this part in the first person, as the book names them. When the part does not name its teller, give the name the book gives them elsewhere if you know the book, and "I" if you do not. null when no character tells the part.',
      'cast: every character who appears, speaks or is spoken of in this part: the fullest name the part gives them, and in aliases the other names and titles by which the part calls them (a surname, a first name, a title with the name, a nickname). Names only, not descriptions such as "my companion".',
      `observations: what this part shows about its characters, at most ${NOTE_LIMITS.observations} of them, for the characters who matter in it. Each one has a character, a facet, a claim, a speaker, a piece of evidence and a confidence.`,
      `lines: at most ${NOTE_LIMITS.lines} passages that show how a character speaks, each with its character, kind and register.`,
    ]),
    points('The parts of an observation:', [
      'character: the name of one character, exactly as it stands in your cast.',
      `facet: ${facets}.`,
      'claim: one or two sentences, specific to this character. "She is kind" is useless; "She hides her kindness behind scolding, and gives most to those she scolds" is a note.',
      'speaker: who speaks in the evidence. self when the character speaks, or tells the story as its first-person narrator; narrator when the telling voice describes them; other when another character speaks of them.',
      `evidence: one continuous passage of at most about ${NOTE_LIMITS.evidenceWords} words, copied from the text exactly, character for character, with nothing left out and nothing tidied.`,
      'confidence: firm when the text leaves no reasonable doubt; tentative when the reading could be disputed.',
    ]),
    points('The parts of a line:', [
      'character: the name of one character, exactly as it stands in your cast.',
      'kind: speech for words the character says; narration for a stretch of their telling, when they are the first-person narrator.',
      `register: the tone of the line: ${EXEMPLAR_REGISTERS.join(', ')}.`,
      `text: one continuous stretch of the text of at most ${NOTE_LIMITS.lineWords} words, copied exactly. Where a speech is broken by the narrator's words, take one piece of it. Prefer what only this character would say; leave out lines anyone could say.`,
    ]),
    points('Rules:', [
      'Write the summary and the claims in the language of the text. Evidence and lines are never translated.',
      "What one character says of another is that character's view: its speaker is other, and it is not a fact of the book.",
      'Note what a character knows and when they learn it, and what is kept from them: the characters will answer readers with what they know and nothing more.',
      'Do not pad. A part that offers little gets a short summary and few notes.',
      'Use only the text in front of you; only the name of a narrator may come from what you know of the book.',
    ]),
  );
}

/**
 * Turns what the model returned into notes: every observation whose evidence,
 * and every line, that is not in the part word for word is left out and
 * counted.
 */
export function checkChapterReading(
  work: Work,
  task: ChapterTask,
  output: ChapterReading,
): ChapterNotes {
  const text = normalizeForMatching(task.text);
  const observations = output.observations.filter((item) => containsPassage(text, item.evidence));
  const lines = output.lines.filter((item) => containsPassage(text, item.text));
  const offered = output.observations.length + output.lines.length;
  return {
    chapterId: task.chapter.id,
    part: task.part,
    parts: task.parts,
    summary: output.summary,
    narrator: output.narrator,
    cast: output.cast,
    observations,
    lines,
    dropped: offered - observations.length - lines.length,
    fingerprint: chapterReadingFingerprint(work, task),
  };
}
