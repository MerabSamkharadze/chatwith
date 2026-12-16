import { z } from 'zod';
import type { CorpusDocument } from '../corpus/document.js';
import { containsPassage, normalizeForMatching, splitIntoSegments } from '../corpus/text.js';
import { requestFingerprint, type ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import { EXEMPLAR_REGISTERS } from '../persona/persona-build.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms } from '../persona/pronouns.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { FACET_SCOPE, FACETS } from './facet.js';
import { documentAttributes } from './study-markup.js';

/** Longest stretch of a text that is read in one go, in characters. */
const SEGMENT_CHARACTERS = 24_000;

/**
 * The most that the notes on one part hold. The notes are the costly part of
 * a study and everything later is written from them, so their size is bounded.
 */
const NOTE_LIMITS = { observations: 10, evidenceWords: 40, passages: 3, lexicon: 8 } as const;

/** Length of a passage put forward to show the manner, in words. */
const PASSAGE_WORDS = { min: 40, max: 160 } as const;

export const SPEAKERS = ['author', 'narrator', 'character', 'witness'] as const;

const observationSchema = z.object({
  facet: z.enum(FACETS),
  claim: z.string(),
  speaker: z.enum(SPEAKERS),
  evidence: z.string(),
  confidence: z.enum(['firm', 'tentative']),
});
export type Observation = z.infer<typeof observationSchema>;

const candidatePassageSchema = z.object({
  register: z.enum(EXEMPLAR_REGISTERS),
  passage: z.string(),
});
export type CandidatePassage = z.infer<typeof candidatePassageSchema>;

const expressionSchema = z.object({ expression: z.string(), gloss: z.string() });

/** What the model returns after reading one part of a document. */
export const readingOutputSchema = z.object({
  summary: z.string(),
  observations: z.array(observationSchema),
  passages: z.array(candidatePassageSchema),
  lexicon: z.array(expressionSchema),
});
export type ReadingOutput = z.infer<typeof readingOutputSchema>;

/** The checked notes on one part of a document, as they are kept in a build. */
export const readingNotesSchema = readingOutputSchema.extend({
  documentId: z.string(),
  /** Position of the part within its document, counted from 1. */
  part: z.number().int().positive(),
  parts: z.number().int().positive(),
  /** Quotations the model returned that are not in the text word for word; they were left out. */
  dropped: z.number().int().nonnegative(),
  /** Marks what the model was asked; a part that would be asked the same again need not be read again. */
  fingerprint: z.string(),
});
export type ReadingNotes = z.infer<typeof readingNotesSchema>;

/** The notes on every document by its id, the parts of a document in their order. */
export function notesByDocument(notes: readonly ReadingNotes[]): Map<string, ReadingNotes[]> {
  const inOrder = notes.toSorted((first, second) => first.part - second.part);
  return Map.groupBy(inOrder, (item) => item.documentId);
}

/** One part of a document that is to be read. */
export interface ReadingTask {
  document: CorpusDocument;
  part: number;
  parts: number;
  text: string;
}

/** Cuts the documents of a corpus into the parts that are read one at a time. */
export function planReading(documents: readonly CorpusDocument[]): ReadingTask[] {
  return documents.flatMap((document) => {
    const segments = splitIntoSegments(document.text, SEGMENT_CHARACTERS);
    return segments.map((text, index) => ({
      document,
      part: index + 1,
      parts: segments.length,
      text,
    }));
  });
}

export function readingRequest(definition: HistoricalDefinition, task: ReadingTask): ModelRequest {
  const { document, part, parts, text } = task;
  return {
    purpose: 'study.notes',
    ...MODEL_SETTINGS.readingNotes,
    system: [{ text: instructions(definition) }],
    messages: [
      {
        role: 'user',
        text: element(
          'document',
          { ...documentAttributes(document), part: `${part} of ${parts}` },
          text,
        ),
      },
    ],
    format: readingOutputSchema,
  };
}

/** Marks what the model is asked when it reads a part: the instructions, the text and the model. */
export function readingFingerprint(definition: HistoricalDefinition, task: ReadingTask): string {
  return requestFingerprint(readingRequest(definition, task));
}

function instructions({ name, born, died, role, pronoun }: HistoricalDefinition): string {
  const forms = pronounForms(pronoun);
  const { he, He, him, his, hisAlone, man } = forms;
  const facets = FACETS.map((facet) => `${facet} (${FACET_SCOPE[facet](forms)})`).join('; ');
  return paragraphs(
    `You are preparing a study of the character of ${name.en} (${born}–${died}), ${role.en}. The study will be written later, from reading notes on everything ${he} left in writing and on what others wrote about ${him}. Your task now is the reading notes on one text, or on one part of a long text.`,
    `Read as a biographer and as an editor at once: what does this text show about the ${man}, and how does ${he} write?`,
    points('What to return:', [
      `summary: two to four sentences on what this text is, what it argues or tells, and why it matters for knowing ${him}.`,
      `observations: what the text shows about ${him}, at most ${NOTE_LIMITS.observations} of them. Each one has a facet, a claim, a speaker, a piece of evidence and a confidence.`,
      `passages: for a text of ${his} own, at most ${NOTE_LIMITS.passages} passages of ${PASSAGE_WORDS.min} to ${PASSAGE_WORDS.max} words each that show ${his} manner at its most characteristic, each with its register. Prefer places where ${he} speaks in ${his} own name or as the narrator; take the speech of a character only when ${he} plainly speaks through it. Return none when the text offers none, and none for a text by someone else.`,
      `lexicon: for a text of ${his} own, at most ${NOTE_LIMITS.lexicon} words or turns of phrase that are ${hisAlone} rather than simply the language of ${his} day, each with a short gloss. None for a text by someone else.`,
    ]),
    points('The parts of an observation:', [
      `facet: ${facets}.`,
      `claim: one or two sentences, specific to ${him}. "${He} loves ${his} country" is useless; "${He} treats love of country as a debt paid in work, and mocks those who pay it in toasts" is a note.`,
      `speaker: who speaks in the evidence. author when ${he} speaks in ${his} own name; narrator for the telling voice of a story or poem; character when a character speaks; witness when the text is by someone else.`,
      `evidence: one continuous passage of at most about ${NOTE_LIMITS.evidenceWords} words, copied from the text exactly, character for character, with nothing left out and nothing tidied.`,
      'confidence: firm when the text leaves no reasonable doubt; tentative when the reading could be disputed.',
    ]),
    points('Rules:', [
      'Write the summary, the claims and the glosses in the language of the text. Evidence and passages are never translated.',
      `In fiction and verse, do not take the opinion of a character for ${his} own. Note instead what ${his} handling of the character shows.`,
      `A text by someone else is testimony or commentary about ${him}: note what it reports, and remember that its author has a view of ${his} own.`,
      `Do not pad. A few observations that are specific to ${him} are worth more than many thin ones. When a part offers little, say so in the summary and return little.`,
      `Use only the text in front of you. Do not bring in what you know about ${him} from elsewhere.`,
    ]),
  );
}

/**
 * Turns what the model returned into notes: every quotation that is not in
 * the text word for word is left out and counted, and a text by someone else
 * keeps neither passages nor lexicon.
 */
export function checkReading(
  definition: HistoricalDefinition,
  task: ReadingTask,
  output: ReadingOutput,
): ReadingNotes {
  const text = normalizeForMatching(task.text);
  const isOwn = task.document.origin === 'own';
  const observations = output.observations.filter((item) => containsPassage(text, item.evidence));
  const passages = isOwn
    ? output.passages.filter((item) => containsPassage(text, item.passage))
    : [];
  const offered = output.observations.length + (isOwn ? output.passages.length : 0);
  return {
    documentId: task.document.id,
    part: task.part,
    parts: task.parts,
    summary: output.summary,
    observations,
    passages,
    lexicon: isOwn ? output.lexicon : [],
    dropped: offered - observations.length - passages.length,
    fingerprint: readingFingerprint(definition, task),
  };
}
