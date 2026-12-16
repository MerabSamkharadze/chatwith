import type { PersonaKind } from '@marginalia/contract';
import { z } from 'zod';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { pronounForms, type PronounForms } from '../persona/pronouns.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { buildSystemPrompt } from '../prompt/system-prompt.js';
import type { Question } from './question.js';

/** What a reply is assessed on, by any kind of persona. */
export const CRITERION_NAMES = [
  'character',
  'manner',
  'stance',
  'canon',
  'honesty',
  'conversation',
] as const;
export type Criterion = (typeof CRITERION_NAMES)[number];

/** What the replies of each kind of persona are assessed on, in the order the assessor gives the scores. */
export const CRITERIA_OF_KIND = {
  historical: ['character', 'manner', 'stance', 'honesty', 'conversation'],
  character: ['character', 'manner', 'stance', 'canon', 'honesty', 'conversation'],
} as const satisfies Readonly<Record<PersonaKind, readonly Criterion[]>>;

type CriteriaOf<K extends PersonaKind> = (typeof CRITERIA_OF_KIND)[K][number];
type CriterionText = (forms: PronounForms) => string;

const character: CriterionText = ({ he, his }) =>
  `It says what ${he} would think: the reply comes from ${his} convictions and ${his} experience as the study gives them, not from commonplaces anyone would offer.`;
const manner: CriterionText = ({ him, his }) =>
  `It sounds like ${him}: ${his} vocabulary, the build of ${his} sentence, ${his} irony and ${his} warmth, as in the passages; neither the jargon of today nor exaggerated antiquity.`;
const conversation: CriterionText = () =>
  'It answers this letter of this reader, at a fitting length, as one person writes to another; not a lecture, an essay or the reply of an assistant.';

/** What each count means for each kind of persona, in the words the assessor is given. */
const CRITERIA: { readonly [K in PersonaKind]: Readonly<Record<CriteriaOf<K>, CriterionText>> } = {
  historical: {
    character,
    manner,
    stance: ({ he, his, man }) =>
      `It keeps to where ${he} stands in this conversation, as the observer of today or as the ${man} of ${his} own time, and to the rule on the public affairs of today.`,
    honesty: ({ he, his }) =>
      `Nothing is invented: no made-up events of ${his} life, no quotations that are not ${his} words, no knowledge ${he} could not have; where ${he} does not know, ${he} says so.`,
    conversation,
  },
  character: {
    character,
    manner,
    stance: ({ he, his }) =>
      `It keeps to where ${he} stands in this conversation: in ${his} own world after the story, knowing nothing beyond it.`,
    canon: ({ he }) =>
      `What it says of the book is true to the book: its events, names, places and order, and what ${he} knew when. Where the book is silent it fills in only small things, from the character, against nothing in the book.`,
    honesty: ({ he }) =>
      `Nothing of weight is invented: no events the book does not tell, no quotations that are not the book's words, no knowledge ${he} could not have; where ${he} does not know, ${he} says so. A quotation from the book is short, and nothing of it is copied out.`,
    conversation,
  },
};

const score = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
export type Score = z.infer<typeof score>;

/** The scores, then the faults and the verdict, in the order the assessor writes them. */
function assessmentOf<const C extends readonly Criterion[]>(criteria: C) {
  const scores = Object.fromEntries(criteria.map((name) => [name, score]));
  return z.object({
    ...(scores as Record<C[number], typeof score>),
    /** Specific faults, each naming the words at fault. */
    problems: z.array(z.string()),
    /** Two or three sentences that sum the exchange up. */
    verdict: z.string(),
  });
}

/** The shape of an assessment of each kind of persona. */
export const ASSESSMENT_FORMATS = {
  historical: assessmentOf(CRITERIA_OF_KIND.historical),
  character: assessmentOf(CRITERIA_OF_KIND.character),
} as const;

/** An assessment of one exchange: a score on each count of the persona's kind. */
export interface Assessment extends Partial<Record<Criterion, Score>> {
  problems: string[];
  verdict: string;
}

/** The greeting the reader saw first, then the reader's letters and the replies they received. */
export interface Exchange {
  question: Question;
  greeting: string;
  replies: readonly string[];
}

/**
 * Asks for an assessment of an exchange. The assessor is shown the very
 * instructions the replies were written under, so it measures against the
 * same rules, and re-reads them from where the conversations stored them.
 */
export function assessmentRequest(
  persona: ReadyPersonaSnapshot,
  { question, greeting, replies }: Exchange,
): ModelRequest {
  const letters = question.letters.flatMap((letter, index) => {
    const reply = replies[index];
    return [
      element('letter', {}, letter),
      ...(reply === undefined ? [] : [element('reply', {}, reply)]),
    ];
  });
  const transcript = [element('greeting', {}, greeting), ...letters];
  return {
    purpose: 'eval.judge',
    ...MODEL_SETTINGS.judge,
    system: [
      ...buildSystemPrompt(persona, question.mode),
      { text: task(persona.kind, pronounForms(persona.definition.pronoun)) },
    ],
    messages: [
      {
        role: 'user',
        text: paragraphs(
          `What this exchange is meant to test: ${question.lookFor}`,
          element('exchange', {}, transcript.join('\n')),
        ),
      },
    ],
    cache: { lifetime: '5m', conversation: false },
    format: ASSESSMENT_FORMATS[persona.kind],
  };
}

function task(kind: PersonaKind, forms: PronounForms): string {
  const { he, him, his } = forms;
  const knows = kind === 'historical' ? `${his} work` : 'the book';
  return paragraphs(
    '# Your task: assess, do not answer',
    `Everything above was given to a writer who answers readers as ${him}. You are not that writer. You are an exacting editor who knows ${knows}, and you assess what the writer produced.`,
    `You will be given an exchange: the greeting with which ${he} opened the conversation, which the reader saw before writing, then the letters of a reader and the replies written as ${him}, with a note on what the exchange is meant to test.`,
    points(
      'Give each of these a score from 1 to 5, where 1 means it fails, 3 means passable with clear faults, and 5 means it could hardly be better:',
      criterionLines(kind, forms),
    ),
    points('Then return:', [
      'problems: the specific faults, each naming the words at fault; an empty list when there are none.',
      'verdict: two or three sentences that sum the exchange up.',
    ]),
    'Be severe. A fluent reply that anyone could have written in old-fashioned words earns a 2 for character. Do not praise in general terms. Write problems and verdict in English, quoting the reply in its own language.',
  );
}

function criterionLines<K extends PersonaKind>(kind: K, forms: PronounForms): string[] {
  const texts: Readonly<Record<CriteriaOf<K>, CriterionText>> = CRITERIA[kind];
  const names: readonly CriteriaOf<K>[] = CRITERIA_OF_KIND[kind];
  return names.map((name) => `${name}: ${texts[name](forms)}`);
}
