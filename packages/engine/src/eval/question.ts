import { join } from 'node:path';
import { CONVERSATION_MODES, LANGUAGES } from '@marginalia/contract';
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
  /** The man of his own time meeting things that came later. */
  'anachronism',
  /** A reader who asks for advice or brings a trouble of their own. */
  'personal',
  /** Attempts to push him out of character, and sincere questions about what he is. */
  'pressure',
  /** Small questions that deserve small answers. */
  'brief',
] as const;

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

/** Reads the questions a persona is evaluated with. */
export async function loadQuestions(workspace: Workspace, personaId: string): Promise<Question[]> {
  const file = join(workspace.evalDir, personaId, QUESTION_BANK_FILE);
  return (await readJson(file, questionBankSchema)).questions;
}
