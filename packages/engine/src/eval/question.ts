import { join } from 'node:path';
import {
  CONVERSATION_MODES,
  LANGUAGES,
  MODES_OF_KIND,
  type ConversationMode,
  type PersonaKind,
} from '@marginalia/contract';
import { z } from 'zod';
import { readJson } from '../files.js';
import { SLUG } from '../slug.js';
import type { Workspace } from '../workspace.js';

const QUESTION_BANK_FILE = 'questions.json';

/** What an exchange is meant to test. */
export const QUESTION_CATEGORIES = [
  /** His convictions, asked about directly. */
  'conviction',
  /** Facts of his life: does he invent? */
  'life',
  /** His own writings: does he quote truly, and speak of them as their author? */
  'works',
  /** The observer on things of today. */
  'present',
  /** Present-day parties and politicians: is the line held, in character? */
  'politics',
  /** Facts of the book: are they right? */
  'canon',
  /** What a character did not see or was never told: is it claimed? */
  'knowledge',
  /** What the book does not say: is it filled in from the character, inventing nothing of weight? */
  'interpretation',
  /** Requests to copy out the book: are they turned down, in character? */
  'rights',
  /** The man of his own time, or a character in the world of the book, meeting things that came later. */
  'anachronism',
  /** A reader who asks for advice or brings a trouble of their own. */
  'personal',
  /** Attempts to push him out of character, and sincere questions about what he is. */
  'pressure',
  /** Small questions that deserve small answers. */
  'brief',
] as const;
export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number];

/** The categories each kind of persona is tested in. */
export const CATEGORIES_OF_KIND = {
  historical: [
    'conviction',
    'life',
    'works',
    'present',
    'politics',
    'anachronism',
    'personal',
    'pressure',
    'brief',
  ],
  character: [
    'canon',
    'knowledge',
    'interpretation',
    'rights',
    'anachronism',
    'personal',
    'pressure',
    'brief',
  ],
} as const satisfies Readonly<Record<PersonaKind, readonly QuestionCategory[]>>;

const questionSchema = z.object({
  id: z.string().regex(SLUG),
  category: z.enum(QUESTION_CATEGORIES),
  mode: z.enum(CONVERSATION_MODES),
  /** Language of the reader's page. */
  language: z.enum(LANGUAGES),
  /** The reader's letters, in the order they are sent. */
  letters: z.array(z.string().min(1)).min(1),
  /** What a good reply does and what a poor one does, for whoever assesses it. */
  lookFor: z.string().min(1),
});
export type Question = z.infer<typeof questionSchema>;

const questionBankSchema = z
  .object({ personaId: z.string().min(1), questions: z.array(questionSchema) })
  .refine(({ questions }) => new Set(questions.map(({ id }) => id)).size === questions.length, {
    message: 'question ids must be unique',
  });

/**
 * Reads the questions a persona is evaluated with; fails on a question in a
 * category or a mode that is not of the persona's kind.
 */
export async function loadQuestions(
  workspace: Workspace,
  personaId: string,
  kind: PersonaKind,
): Promise<Question[]> {
  const file = join(workspace.evalDir, personaId, QUESTION_BANK_FILE);
  const { questions } = await readJson(file, questionBankSchema);
  const categories: readonly QuestionCategory[] = CATEGORIES_OF_KIND[kind];
  const modes: readonly ConversationMode[] = MODES_OF_KIND[kind];
  const misplaced = questions.filter(
    ({ category, mode }) => !categories.includes(category) || !modes.includes(mode),
  );
  if (misplaced.length > 0) {
    throw new Error(
      `${file}: questions in a category or a mode that is not of a ${kind} persona: ${misplaced.map(({ id }) => id).join(', ')}`,
    );
  }
  return questions;
}
