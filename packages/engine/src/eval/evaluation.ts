import type { ChatFailureReason } from '@marginalia/contract';
import { ConversationEngine, greetingOf } from '../chat/conversation-engine.js';
import type { ReplyTrace } from '../chat/conversation-record.js';
import { mapWithLimit } from '../concurrency.js';
import { ModelError } from '../model/model-error.js';
import { complete, readStructured, type ModelGateway } from '../model/model-gateway.js';
import type { ToolCall } from '../model/model-request.js';
import { EVALUATION_CONVERSATION } from '../model/model-settings.js';
import { MAX_QUOTED_WORDS } from '../chat/reply-format.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { checkReply, type CheckSource, type Finding } from './checks.js';
import {
  ASSESSMENT_FORMATS,
  assessmentRequest,
  CRITERIA_OF_KIND,
  type Assessment,
  type Criterion,
  type Exchange,
} from './judge.js';
import type { Question } from './question.js';

/** How many exchanges run at a time once the standing prompt has been stored. */
const EVALUATION_CONCURRENCY = 4;

/** One question of the bank and what came of it. */
export interface ExchangeResult {
  question: Question;
  /** The persona's opening words, which the reader saw before writing. */
  greeting: string;
  /** The persona's replies, one per letter that was answered. */
  replies: string[];
  /** For each reply, the calls of the book's tools made before it was written, in order. */
  toolCalls: ToolCall[][];
  /** Why the exchange stopped before its last letter, if it did. */
  failure: ChatFailureReason | null;
  findings: Finding[];
  /** `null` when assessment was not asked for or could not be had. */
  assessment: Assessment | null;
}

export interface EvaluationRun {
  personaId: string;
  buildId: string;
  /** What the replies were assessed on, which depends on the kind of persona. */
  criteria: readonly Criterion[];
  startedAt: string;
  finishedAt: string;
  results: ExchangeResult[];
}

export interface EvaluationOptions {
  /** Whether a model assesses each exchange, besides the automatic checks. */
  assess: boolean;
}

/** Puts the questions of a bank to a persona and examines the replies. */
export class Evaluation {
  readonly #conversations: ConversationEngine;

  constructor(
    private readonly gateway: ModelGateway,
    private readonly persona: ReadyPersonaSnapshot,
  ) {
    this.#conversations = new ConversationEngine(gateway, EVALUATION_CONVERSATION);
  }

  async run(questions: readonly Question[], options: EvaluationOptions): Promise<EvaluationRun> {
    const startedAt = new Date().toISOString();
    const byMode = Map.groupBy(questions, (question) => question.mode);
    const results: ExchangeResult[] = [];
    for (const group of byMode.values()) {
      results.push(...(await this.#runGroup(group, options)));
    }
    return {
      personaId: this.persona.definition.id,
      buildId: this.persona.build.manifest.id,
      criteria: CRITERIA_OF_KIND[this.persona.kind],
      startedAt,
      finishedAt: new Date().toISOString(),
      results,
    };
  }

  /**
   * Runs the questions of one mode. The first goes alone: it stores the
   * standing prompt, which the others, running side by side, then re-read.
   */
  async #runGroup(
    questions: readonly Question[],
    options: EvaluationOptions,
  ): Promise<ExchangeResult[]> {
    const [first, ...rest] = questions;
    if (!first) return [];
    const exchange = (question: Question) => this.#exchange(question, options);
    return [await exchange(first), ...(await mapWithLimit(rest, EVALUATION_CONCURRENCY, exchange))];
  }

  async #exchange(question: Question, { assess }: EvaluationOptions): Promise<ExchangeResult> {
    const { greeting, replies, toolCalls, failure } = await this.#converse(question);
    const findings = replies.flatMap((reply, index) =>
      checkReply(
        { reply, letters: question.letters.slice(0, index + 1) },
        checkSourceOf(this.persona),
      ),
    );
    const assessment =
      assess && replies.length > 0 ? await this.#assess({ question, greeting, replies }) : null;
    return { question, greeting, replies, toolCalls, failure, findings, assessment };
  }

  async #converse(
    question: Question,
  ): Promise<Pick<ExchangeResult, 'greeting' | 'replies' | 'toolCalls' | 'failure'>> {
    let record = this.#conversations.open(this.persona, question.mode, question.language);
    const greeting = greetingOf(record.conversation).text;
    const replies: string[] = [];
    const toolCalls: ToolCall[][] = [];
    for (const letter of question.letters) {
      for await (const event of this.#conversations.reply(this.persona, record, letter)) {
        if (event.type === 'failed') return { greeting, replies, toolCalls, failure: event.reason };
        if (event.type === 'completed') {
          record = event.record;
          replies.push(event.personaMessage.text);
          toolCalls.push(callsOf(record.traces.at(-1)));
        }
      }
    }
    return { greeting, replies, toolCalls, failure: null };
  }

  async #assess(exchange: Exchange): Promise<Assessment | null> {
    try {
      const request = assessmentRequest(this.persona, exchange);
      return readStructured(
        await complete(this.gateway, request),
        ASSESSMENT_FORMATS[this.persona.kind],
      );
    } catch (error) {
      if (error instanceof ModelError) return null;
      throw error;
    }
  }
}

/** The calls of tools behind a reply, in the order they were made. */
function callsOf(trace: ReplyTrace | undefined): ToolCall[] {
  return (trace?.toolSteps ?? []).flatMap((step) => step.results.map((result) => result.call));
}

/**
 * What the replies of a persona are checked against: a person from history
 * quotes their own writings at any length, a character quotes the book briefly.
 */
function checkSourceOf(persona: ReadyPersonaSnapshot): CheckSource {
  return persona.kind === 'historical'
    ? { passages: persona.corpus, maxQuotedWords: null }
    : { passages: persona.work, maxQuotedWords: MAX_QUOTED_WORDS };
}
