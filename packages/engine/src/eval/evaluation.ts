import type { ChatFailureReason } from '@marginalia/contract';
import { ConversationEngine, greetingOf } from '../chat/conversation-engine.js';
import { mapWithLimit } from '../concurrency.js';
import { ModelError } from '../model/model-error.js';
import { complete, readStructured, type ModelGateway } from '../model/model-gateway.js';
import { EVALUATION_CONVERSATION } from '../model/model-settings.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { checkReply, type Finding } from './checks.js';
import { assessmentRequest, assessmentSchema, type Assessment, type Exchange } from './judge.js';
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
  /** Why the exchange stopped before its last letter, if it did. */
  failure: ChatFailureReason | null;
  findings: Finding[];
  /** `null` when assessment was not asked for or could not be had. */
  assessment: Assessment | null;
}

export interface EvaluationRun {
  personaId: string;
  buildId: string;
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
    const { greeting, replies, failure } = await this.#converse(question);
    const findings = replies.flatMap((reply, index) =>
      checkReply({ reply, letters: question.letters.slice(0, index + 1) }, this.persona.corpus),
    );
    const assessment =
      assess && replies.length > 0 ? await this.#assess({ question, greeting, replies }) : null;
    return { question, greeting, replies, failure, findings, assessment };
  }

  async #converse(
    question: Question,
  ): Promise<Pick<ExchangeResult, 'greeting' | 'replies' | 'failure'>> {
    let record = this.#conversations.open(this.persona, question.mode, question.language);
    const greeting = greetingOf(record.conversation).text;
    const replies: string[] = [];
    for (const letter of question.letters) {
      for await (const event of this.#conversations.reply(this.persona, record, letter)) {
        if (event.type === 'failed') return { greeting, replies, failure: event.reason };
        if (event.type === 'completed') {
          record = event.record;
          replies.push(event.personaMessage.text);
        }
      }
    }
    return { greeting, replies, failure: null };
  }

  async #assess(exchange: Exchange): Promise<Assessment | null> {
    try {
      const request = assessmentRequest(this.persona, exchange);
      return readStructured(await complete(this.gateway, request), assessmentSchema);
    } catch (error) {
      if (error instanceof ModelError) return null;
      throw error;
    }
  }
}
