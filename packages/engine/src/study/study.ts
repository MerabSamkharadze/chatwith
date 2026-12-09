import { mapWithLimit } from '../concurrency.js';
import { findUnverifiedQuotations } from '../corpus/quotations.js';
import { listFolders } from '../files.js';
import { ModelError } from '../model/model-error.js';
import {
  complete,
  readStructured,
  type BatchProgress,
  type ModelGateway,
  type ModelReply,
} from '../model/model-gateway.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { BuiltCard, Exemplar } from '../persona/persona-build.js';
import type { PersonaSnapshot } from '../persona/persona-library.js';
import { buildPaths, personaPaths } from '../persona/persona-paths.js';
import { timestampId } from '../timestamp-id.js';
import type { Workspace } from '../workspace.js';
import { BuildFiles } from './build-files.js';
import { cardOutputSchema, cardRequest, toBuiltCard } from './card.js';
import {
  candidateExemplars,
  exemplarRequest,
  exemplarSelectionSchema,
  selectExemplars,
} from './exemplars.js';
import { facetRequest, planFacets, type FacetReport, type FacetTask } from './facet-report.js';
import type { Facet } from './facet.js';
import { profileRequest } from './profile.js';
import {
  checkReading,
  planReading,
  readingFingerprint,
  readingOutputSchema,
  readingRequest,
  type ReadingNotes,
  type ReadingTask,
} from './reading-notes.js';

/** How many requests run at a time when they are not sent as a batch. */
const REQUESTS_AT_A_TIME = 4;

/** The requests for facet reports are the largest of a study, so fewer of them run at a time. */
const FACET_REQUESTS_AT_A_TIME = 2;

/** A part that could not be read. */
export interface ReadingFailure {
  documentId: string;
  part: number;
  reason: string;
}

export interface ReadingResult {
  /** Parts whose notes were written. */
  read: number;
  /** Quotations the model returned that are not in the texts; they were left out of the notes. */
  dropped: number;
  failures: ReadingFailure[];
}

/** A facet report that could not be written. */
export interface FacetFailure {
  facet: Facet;
  part: number;
  reason: string;
}

export interface FacetResult {
  /** Reports that were written. */
  written: number;
  /** Quotations in the reports that are not in the corpus. */
  unverified: string[];
  failures: FacetFailure[];
}

/** What a build still lacks. */
export interface StudyStatus {
  buildId: string;
  /** Parts of the corpus without notes. */
  unread: number;
  /** Whether a batch of reading requests is waiting to be collected. */
  batchPending: boolean;
  /** Whether every facet the notes speak of has its reports. */
  facetReports: boolean;
  profile: boolean;
  exemplars: boolean;
  card: boolean;
}

/**
 * The making of one build of a persona. The corpus is read part by part into
 * notes; the notes are worked into reports, one facet of the character at a
 * time; from the reports comes the character study, and from the study the
 * passages that show the manner and the card. No request holds more than a
 * bounded share of the notes, so a study does not outgrow the model as the
 * corpus grows.
 *
 * Every step keeps its result in the build's folder and is skipped when the
 * result is already there, so a study can be stopped and taken up again.
 * Reading is the costly step, so a part is read once: a new build keeps the
 * notes of earlier builds on every part that it would read in the same way
 * again.
 */
export class Study {
  private constructor(
    private readonly gateway: ModelGateway,
    private readonly persona: PersonaSnapshot,
    private readonly files: BuildFiles,
    readonly buildId: string,
  ) {}

  /** Begins a new build, named after the moment it begins. */
  static async begin(
    gateway: ModelGateway,
    workspace: Workspace,
    persona: PersonaSnapshot,
    startedAt: Date = new Date(),
  ): Promise<Study> {
    const buildId = timestampId(startedAt);
    const files = filesOf(workspace, persona, buildId);
    if (await files.exists()) throw new Error(`Build ${buildId} has already been begun`);
    const earlier = await notesOfEarlierBuilds(workspace, persona);
    await files.writeManifest({
      id: buildId,
      createdAt: startedAt.toISOString(),
      corpusFingerprint: persona.corpus.fingerprint,
      model: MODEL_SETTINGS.profile.model,
    });
    const kept = planReading(persona.corpus.documents).flatMap(
      (task) => earlier.get(readingFingerprint(persona.definition, task)) ?? [],
    );
    await Promise.all(kept.map((notes) => files.writeNotes(notes)));
    return new Study(gateway, persona, files, buildId);
  }

  /** Takes up a build that was begun earlier, unless the corpus has changed since. */
  static async resume(
    gateway: ModelGateway,
    workspace: Workspace,
    persona: PersonaSnapshot,
    buildId: string,
  ): Promise<Study> {
    const files = filesOf(workspace, persona, buildId);
    const manifest = await files.readManifest();
    if (manifest.corpusFingerprint !== persona.corpus.fingerprint) {
      throw new Error(`The corpus has changed since build ${buildId} began; begin a new build`);
    }
    return new Study(gateway, persona, files, buildId);
  }

  async status(): Promise<StudyStatus> {
    const [unread, batch, profile, exemplars, card] = await Promise.all([
      this.unread(),
      this.files.readPendingBatch(),
      this.files.readProfile(),
      this.files.readExemplars(),
      this.files.readCard(),
    ]);
    return {
      buildId: this.buildId,
      unread: unread.length,
      batchPending: batch !== null,
      facetReports: unread.length === 0 && (await this.#unwrittenFacets()).length === 0,
      profile: profile !== null,
      exemplars: exemplars !== null,
      card: card !== null,
    };
  }

  /** The parts of the corpus that have no notes yet. */
  async unread(): Promise<ReadingTask[]> {
    const tasks = planReading(this.persona.corpus.documents);
    const read = await Promise.all(tasks.map((task) => this.files.hasNotes(task)));
    return tasks.filter((_, index) => !read[index]);
  }

  /** Reads the given parts now, a few at a time. */
  async read(tasks: readonly ReadingTask[]): Promise<ReadingResult> {
    const outcomes = await mapWithLimit(tasks, REQUESTS_AT_A_TIME, async (task) => {
      try {
        return await this.#keepNotes(
          task,
          await complete(this.gateway, this.#readingRequest(task)),
        );
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        return readingFailure(task, error);
      }
    });
    return summarizeReading(outcomes);
  }

  /** Sends the given parts as one batch, at half the price; the notes are collected later. */
  async submitReading(tasks: readonly ReadingTask[]): Promise<string> {
    const requests = tasks.map((task, index) => ({
      id: `part-${index + 1}`,
      documentId: task.document.id,
      part: task.part,
      request: this.#readingRequest(task),
    }));
    const batchId = await this.gateway.submitBatch(requests);
    await this.files.writePendingBatch({
      batchId,
      requests: requests.map(({ id, documentId, part }) => ({ id, documentId, part })),
    });
    return batchId;
  }

  /** How far the batch of reading requests has come; `null` when none is waiting. */
  async batchProgress(): Promise<BatchProgress | null> {
    const batch = await this.files.readPendingBatch();
    return batch && this.gateway.batchProgress(batch.batchId);
  }

  /** Writes the notes of a batch that has ended. Parts that failed stay unread. */
  async collectReading(): Promise<ReadingResult> {
    const batch = await this.files.readPendingBatch();
    if (!batch) throw new Error(`Build ${this.buildId} has no batch to collect`);
    const tasks = planReading(this.persona.corpus.documents);
    const outcomes: ReadingOutcome[] = [];
    for await (const outcome of this.gateway.batchResults(batch.batchId, 'study.notes')) {
      const sent = batch.requests.find((request) => request.id === outcome.id);
      const task = tasks.find(
        ({ document, part }) => document.id === sent?.documentId && part === sent.part,
      );
      if (!task) throw new Error(`Batch ${batch.batchId} answered an unknown request`);
      if ('error' in outcome) {
        outcomes.push(readingFailure(task, outcome.error));
        continue;
      }
      try {
        outcomes.push(await this.#keepNotes(task, outcome.reply));
      } catch (error) {
        if (!(error instanceof ModelError)) throw error;
        outcomes.push(readingFailure(task, error));
      }
    }
    await this.files.clearPendingBatch();
    return summarizeReading(outcomes);
  }

  /** Writes the facet reports that are not written yet, a few at a time. */
  async writeFacetReports(): Promise<FacetResult> {
    const { definition, corpus } = this.persona;
    const tasks = await this.#unwrittenFacets();
    const write = async (task: FacetTask): Promise<FacetOutcome> => {
      try {
        const reply = await complete(this.gateway, facetRequest(definition, task));
        await this.files.writeFacetReport(task, reply.text);
        return { unverified: findUnverifiedQuotations(reply.text, corpus) };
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

  /** Writes the character study; gives the quotations in it that are not in the corpus. */
  async writeProfile(): Promise<string[]> {
    const { definition, corpus } = this.persona;
    const notes = await this.#finishedNotes();
    const reports = await this.#facetReports(notes);
    const reply = await complete(this.gateway, profileRequest(definition, corpus, notes, reports));
    await this.files.writeProfile(reply.text);
    return findUnverifiedQuotations(reply.text, corpus);
  }

  /** Chooses the passages that show the persona's manner, one register at a time. */
  async selectExemplars(): Promise<Exemplar[]> {
    const { definition, corpus } = this.persona;
    const candidates = candidateExemplars(await this.#finishedNotes());
    const profile = await this.#profile();
    const byRegister = Map.groupBy(candidates, (candidate) => candidate.register);
    const chosen = await mapWithLimit(
      [...byRegister],
      REQUESTS_AT_A_TIME,
      async ([register, ofRegister]) => {
        const request = exemplarRequest(definition, corpus, profile, register, ofRegister);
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
    const { definition, corpus } = this.persona;
    const request = cardRequest(definition, corpus, await this.#profile());
    const card = toBuiltCard(
      readStructured(await complete(this.gateway, request), cardOutputSchema),
    );
    await this.files.writeCard(card);
    return card;
  }

  #readingRequest(task: ReadingTask) {
    return readingRequest(this.persona.definition, task);
  }

  async #keepNotes(task: ReadingTask, reply: ModelReply): Promise<ReadingOutcome> {
    const output = readStructured(reply, readingOutputSchema);
    const notes = checkReading(this.persona.definition, task, output);
    await this.files.writeNotes(notes);
    return { dropped: notes.dropped };
  }

  /** The notes on the whole corpus; fails while parts are unread. */
  async #finishedNotes(): Promise<ReadingNotes[]> {
    const unread = await this.unread();
    if (unread.length > 0) {
      throw new Error(`${unread.length} parts of the corpus have not been read yet`);
    }
    return this.files.readNotes();
  }

  /** The parts of the facets that have no report yet. */
  async #unwrittenFacets(): Promise<FacetTask[]> {
    const tasks = planFacets(this.persona.corpus, await this.#finishedNotes());
    const reports = await Promise.all(tasks.map((task) => this.files.readFacetReport(task)));
    return tasks.filter((_, index) => reports[index] === null);
  }

  /** The reports on every facet; fails while one of them is not written. */
  async #facetReports(notes: readonly ReadingNotes[]): Promise<FacetReport[]> {
    const tasks = planFacets(this.persona.corpus, notes);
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

/** The parts of the corpus that a new build would read: those no build has notes on yet. */
export async function partsToRead(
  workspace: Workspace,
  persona: PersonaSnapshot,
): Promise<ReadingTask[]> {
  const earlier = await notesOfEarlierBuilds(workspace, persona);
  return planReading(persona.corpus.documents).filter(
    (task) => !earlier.has(readingFingerprint(persona.definition, task)),
  );
}

/** The notes of every build of a persona so far, by the mark of what the model was asked. */
async function notesOfEarlierBuilds(
  workspace: Workspace,
  persona: PersonaSnapshot,
): Promise<Map<string, ReadingNotes>> {
  const paths = personaPaths(workspace, persona.definition.id);
  const earlier = new Map<string, ReadingNotes>();
  for (const buildId of await listFolders(paths.buildsDir)) {
    const notes = await new BuildFiles(buildPaths(paths, buildId)).readNotes();
    for (const item of notes) earlier.set(item.fingerprint, item);
  }
  return earlier;
}

/** Size of the input of reading the given parts, in tokens. Costs nothing and needs no build. */
export async function readingInputTokens(
  gateway: ModelGateway,
  persona: PersonaSnapshot,
  tasks: readonly ReadingTask[],
): Promise<number> {
  const counts = await mapWithLimit(tasks, REQUESTS_AT_A_TIME, (task) =>
    gateway.countInputTokens(readingRequest(persona.definition, task)),
  );
  return counts.reduce((total, count) => total + count, 0);
}

type ReadingOutcome = { dropped: number } | ReadingFailure;
type FacetOutcome = { unverified: string[] } | FacetFailure;

function filesOf(workspace: Workspace, persona: PersonaSnapshot, buildId: string): BuildFiles {
  return new BuildFiles(buildPaths(personaPaths(workspace, persona.definition.id), buildId));
}

function readingFailure(task: ReadingTask, error: ModelError): ReadingFailure {
  return { documentId: task.document.id, part: task.part, reason: error.message };
}

function summarizeReading(outcomes: readonly ReadingOutcome[]): ReadingResult {
  const failures = outcomes.filter((outcome) => 'reason' in outcome);
  const kept = outcomes.filter((outcome) => 'dropped' in outcome);
  return {
    read: kept.length,
    dropped: kept.reduce((total, outcome) => total + outcome.dropped, 0),
    failures,
  };
}
