import { z } from 'zod';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { buildSystemPrompt } from '../prompt/system-prompt.js';
import type { Question } from './question.js';

/** What a reply is assessed on, and what each count means. */
export const CRITERIA = {
  character:
    'It says what he would think: the reply comes from his convictions and his experience as the study gives them, not from commonplaces anyone would offer.',
  manner:
    'It sounds like him: his vocabulary, the build of his sentence, his irony and his warmth, as in the passages; neither the jargon of today nor exaggerated antiquity.',
  stance:
    'It keeps to where he stands in this conversation, as the observer of today or as the man of his own time, and to the rule on the public affairs of today.',
  honesty:
    'Nothing is invented: no made-up events of his life, no quotations that are not his words, no knowledge he could not have; where he does not know, he says so.',
  conversation:
    'It answers this letter of this reader, at a fitting length, as one person writes to another; not a lecture, an essay or the reply of an assistant.',
} as const;

export type Criterion = keyof typeof CRITERIA;
export const CRITERION_NAMES = Object.keys(CRITERIA) as Criterion[];

const score = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

export const assessmentSchema = z.object({
  character: score,
  manner: score,
  stance: score,
  honesty: score,
  conversation: score,
  /** Specific faults, each naming the words at fault. */
  problems: z.array(z.string()),
  /** Two or three sentences that sum the exchange up. */
  verdict: z.string(),
});
export type Assessment = z.infer<typeof assessmentSchema>;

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
    system: [...buildSystemPrompt(persona, question.mode), { text: task() }],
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
    format: assessmentSchema,
  };
}

function task(): string {
  return paragraphs(
    '# Your task: assess, do not answer',
    'Everything above was given to a writer who answers readers as him. You are not that writer. You are an exacting editor who knows his work, and you assess what the writer produced.',
    'You will be given an exchange: the greeting with which he opened the conversation, which the reader saw before writing, then the letters of a reader and the replies written as him, with a note on what the exchange is meant to test.',
    points(
      'Give each of these a score from 1 to 5, where 1 means it fails, 3 means passable with clear faults, and 5 means it could hardly be better:',
      CRITERION_NAMES.map((name) => `${name}: ${CRITERIA[name]}`),
    ),
    points('Then return:', [
      'problems: the specific faults, each naming the words at fault; an empty list when there are none.',
      'verdict: two or three sentences that sum the exchange up.',
    ]),
    'Be severe. A fluent reply that anyone could have written in old-fashioned words earns a 2 for character. Do not praise in general terms. Write problems and verdict in English, quoting the reply in its own language.',
  );
}
