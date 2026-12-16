import { mapWithLimit } from '../concurrency.js';
import { findUnverifiedQuotations, type PassageSource } from '../corpus/quotations.js';
import { ModelError } from '../model/model-error.js';
import {
  complete,
  readStructured,
  type ModelGateway,
  type ModelReply,
} from '../model/model-gateway.js';
import type { ModelRequest } from '../model/model-request.js';
import type { BuiltCard, Exemplar, ExemplarRegister } from '../persona/persona-build.js';
import type { BuildFiles } from './build-files.js';
import { exemplarSelectionSchema, selectExemplars } from './exemplars.js';
import type { FacetReport, FacetTask } from './facet-parts.js';
import { REQUESTS_AT_A_TIME } from './part-reading.js';

/** The requests for facet reports are the largest of a study, so fewer of them run at a time. */
const FACET_REQUESTS_AT_A_TIME = 2;

/**
 * What the steps after the reading work from, and how they ask: the notes on
 * one persona, and the prompts of its kind.
 */
export interface StudySubject<F extends string> {
  /** Where the quotations of the reports and of the study are looked up. */
  passages: PassageSource;
  /** The parts of the facets to report on; fails while the notes are not finished. */
  facetTasks(): Promise<FacetTask<F>[]>;
  facetRequest(task: FacetTask<F>): ModelRequest;
  profileRequest(reports: readonly FacetReport<F>[]): Promise<ModelRequest>;
  /** The passages the notes put forward as showing the manner, each with an id to choose it by. */
  exemplarCandidates(): Promise<Exemplar[]>;
  exemplarRequest(
    profile: string,
    register: ExemplarRegister,
    candidates: readonly Exemplar[],
  ): ModelRequest;
  cardRequest(profile: string): ModelRequest;
  /** The card as a build keeps it, from the model's reply. */
  readCard(reply: ModelReply): BuiltCard;
}

/** A facet report that could not be written. */
export interface FacetFailure<F extends string> {
  facet: F;
  part: number;
  reason: string;
}

export interface FacetResult<F extends string> {
  /** Reports that were written. */
  written: number;
  /** Quotations in the reports that are not in the material. */
  unverified: string[];
  failures: FacetFailure<F>[];
}

/** Which of the steps after the reading have their result in the build. */
export interface StepsStatus {
  /** Whether every facet the notes speak of has its reports. */
  facetReports: boolean;
  profile: boolean;
  exemplars: boolean;
  card: boolean;
}

/**
 * The steps of a build that follow the reading: the reports on the facets of
 * the character, the character study written from them, the passages that
 * show the manner, and the card. Every step keeps its result in the build's
 * folder and is skipped when the result is there.
 */
export class BuildSteps<F extends string> {
  constructor(
    private readonly gateway: ModelGateway,
    private readonly subject: StudySubject<F>,
    private readonly files: BuildFiles,
    private readonly buildId: string,
  ) {}

  /** Which steps are done. While the notes are not finished, no facet counts as reported on. */
  async status(notesFinished: boolean): Promise<StepsStatus> {
    const [unwritten, profile, exemplars, card] = await Promise.all([
      notesFinished ? this.unwrittenFacets() : null,
      this.files.readProfile(),
      this.files.readExemplars(),
      this.files.readCard(),
    ]);
    return {
      facetReports: unwritten?.length === 0,
      profile: profile !== null,
      exemplars: exemplars !== null,
      card: card !== null,
    };
  }

  /** The parts of the facets that have no report yet. */
  async unwrittenFacets(): Promise<FacetTask<F>[]> {
    const tasks = await this.subject.facetTasks();
    const reports = await Promise.all(tasks.map((task) => this.files.readFacetReport(task)));
    return tasks.filter((_, index) => reports[index] === null);
  }

  /** Writes the facet reports that are not written yet, a few at a time. */
  async writeFacetReports(): Promise<FacetResult<F>> {
    const tasks = await this.unwrittenFacets();
    const write = async (task: FacetTask<F>): Promise<FacetOutcome<F>> => {
      try {
        const reply = await complete(this.gateway, this.subject.facetRequest(task));
        await this.files.writeFacetReport(task, reply.text);
        return { unverified: findUnverifiedQuotations(reply.text, this.subject.passages) };
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        return { facet: task.facet, part: task.part, reason: error.message };
      }
    };
    const outcomes = await mapWithLimit(tasks, FACET_REQUESTS_AT_A_TIME, write);
    const written = outcomes.filter((outcome) => 'unverified' in outcome);
    return {
      written: written.length,
      unverified: written.flatMap((outcome) => outcome.unverified),
      failures: outcomes.filter((outcome) => 'reason' in outcome),
    };
  }

  /** Writes the character study; gives the quotations in it that are not in the material. */
  async writeProfile(): Promise<string[]> {
    const request = await this.subject.profileRequest(await this.#facetReports());
    const reply = await complete(this.gateway, request);
    await this.files.writeProfile(reply.text);
    return findUnverifiedQuotations(reply.text, this.subject.passages);
  }

  /** Chooses the passages that show the persona's manner, one register at a time. */
  async selectExemplars(): Promise<Exemplar[]> {
    const candidates = await this.subject.exemplarCandidates();
    const profile = await this.#profile();
    const byRegister = Map.groupBy(candidates, (candidate) => candidate.register);
    const chosen = await mapWithLimit(
      [...byRegister],
      REQUESTS_AT_A_TIME,
      async ([register, ofRegister]) => {
        const request = this.subject.exemplarRequest(profile, register, ofRegister);
        const reply = await complete(this.gateway, request);
        return selectExemplars(ofRegister, readStructured(reply, exemplarSelectionSchema));
      },
    );
    const exemplars = chosen.flat();
    if (exemplars.length === 0) throw new Error('No passage was chosen to show the manner');
    await this.files.writeExemplars(exemplars);
    return exemplars;
  }

  /** Writes the card and the openings of the conversations. */
  async writeCard(): Promise<BuiltCard> {
    const request = this.subject.cardRequest(await this.#profile());
    const card = this.subject.readCard(await complete(this.gateway, request));
    await this.files.writeCard(card);
    return card;
  }

  /** The reports on every facet; fails while one of them is not written. */
  async #facetReports(): Promise<FacetReport<F>[]> {
    const tasks = await this.subject.facetTasks();
    return Promise.all(
      tasks.map(async (task) => {
        const { facet, part, parts } = task;
        const text = await this.files.readFacetReport(task);
        if (text === null) {
          throw new Error(`Build ${this.buildId} has no report on ${facet}, part ${part}, yet`);
        }
        return { facet, part, parts, text };
      }),
    );
  }

  async #profile(): Promise<string> {
    const profile = await this.files.readProfile();
    if (profile === null) throw new Error(`Build ${this.buildId} has no character study yet`);
    return profile;
  }
}

type FacetOutcome<F extends string> = { unverified: string[] } | FacetFailure<F>;
