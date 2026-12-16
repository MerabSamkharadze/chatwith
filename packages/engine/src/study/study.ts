import { mapWithLimit } from '../concurrency.js';
import { listFolders } from '../files.js';
import { readStructured, type BatchProgress, type ModelGateway } from '../model/model-gateway.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { HistoricalPersona } from '../persona/persona-library.js';
import { buildPaths, personaPaths } from '../persona/persona-paths.js';
import { timestampId } from '../timestamp-id.js';
import type { Workspace } from '../workspace.js';
import { BuildFiles } from './build-files.js';
import { BuildSteps, type StepsStatus, type StudySubject } from './build-steps.js';
import { cardOutputSchema, cardRequest, toBuiltCard } from './card.js';
import { candidateExemplars, exemplarRequest } from './exemplars.js';
import { facetRequest, planFacets } from './facet-report.js';
import type { Facet } from './facet.js';
import {
  batchProgressOf,
  collectParts,
  readParts,
  REQUESTS_AT_A_TIME,
  submitParts,
  type PartReading,
  type ReadingResult,
} from './part-reading.js';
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

/** What a build still lacks. */
export interface StudyStatus extends StepsStatus {
  buildId: string;
  /** Parts of the corpus without notes. */
  unread: number;
  /** Whether a batch of reading requests is waiting to be collected. */
  batchPending: boolean;
}

/**
 * The making of one build of a persona from history. The corpus is read part
 * by part into notes; from the notes come the reports on the facets of the
 * character, the character study, the passages that show the manner and the
 * card (`steps`). No request holds more than a bounded share of the notes, so
 * a study does not outgrow the model as the corpus grows.
 *
 * Every step keeps its result in the build's folder and is skipped when the
 * result is already there, so a study can be stopped and taken up again.
 * Reading is the costly step, so a part is read once: a new build keeps the
 * notes of earlier builds on every part that it would read in the same way
 * again.
 */
export class Study {
  /** The steps that follow the reading. */
  readonly steps: BuildSteps<Facet>;
  readonly #reading: PartReading<ReadingTask>;

  private constructor(
    private readonly gateway: ModelGateway,
    private readonly persona: HistoricalPersona,
    private readonly files: BuildFiles,
    readonly buildId: string,
  ) {
    this.steps = new BuildSteps(gateway, this.#subject(), files, buildId);
    this.#reading = {
      purpose: 'study.notes',
      locate: ({ document, part }) => ({ textId: document.id, part }),
      request: (task) => readingRequest(persona.definition, task),
      keep: async (task, reply) => {
        const output = readStructured(reply, readingOutputSchema);
        const notes = checkReading(persona.definition, task, output);
        await files.writeNotes(notes);
        return notes.dropped;
      },
      batch: files,
    };
  }

  /** Begins a new build, named after the moment it begins. */
  static async begin(
    gateway: ModelGateway,
    workspace: Workspace,
    persona: HistoricalPersona,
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
    persona: HistoricalPersona,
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
    const [unread, batch] = await Promise.all([this.unread(), this.files.readPendingBatch()]);
    const steps = await this.steps.status(unread.length === 0);
    return { buildId: this.buildId, unread: unread.length, batchPending: batch !== null, ...steps };
  }

  /** The parts of the corpus that have no notes yet. */
  async unread(): Promise<ReadingTask[]> {
    const tasks = planReading(this.persona.corpus.documents);
    const read = await Promise.all(tasks.map((task) => this.files.hasNotes(task)));
    return tasks.filter((_, index) => !read[index]);
  }

  /** Reads the given parts now, a few at a time. */
  read(tasks: readonly ReadingTask[]): Promise<ReadingResult> {
    return readParts(this.gateway, this.#reading, tasks);
  }

  /** Sends the given parts as one batch, at half the price; the notes are collected later. */
  submitReading(tasks: readonly ReadingTask[]): Promise<string> {
    return submitParts(this.gateway, this.#reading, tasks);
  }

  /** How far the batch of reading requests has come; `null` when none is waiting. */
  batchProgress(): Promise<BatchProgress | null> {
    return batchProgressOf(this.gateway, this.#reading);
  }

  /** Writes the notes of a batch that has ended. Parts that failed stay unread. */
  collectReading(): Promise<ReadingResult> {
    return collectParts(this.gateway, this.#reading, planReading(this.persona.corpus.documents));
  }

  /** The notes on the whole corpus; fails while parts are unread. */
  async #finishedNotes(): Promise<ReadingNotes[]> {
    const unread = await this.unread();
    if (unread.length > 0) {
      throw new Error(`${unread.length} parts of the corpus have not been read yet`);
    }
    return this.files.readNotes();
  }

  #subject(): StudySubject<Facet> {
    const { definition, corpus } = this.persona;
    return {
      passages: corpus,
      facetTasks: async () => planFacets(corpus, await this.#finishedNotes()),
      facetRequest: (task) => facetRequest(definition, task),
      profileRequest: async (reports) =>
        profileRequest(definition, corpus, await this.#finishedNotes(), reports),
      exemplarCandidates: async () => candidateExemplars(await this.#finishedNotes()),
      exemplarRequest: (profile, register, candidates) =>
        exemplarRequest(definition, corpus, profile, register, candidates),
      cardRequest: (profile) => cardRequest(definition, corpus, profile),
      readCard: (reply) => toBuiltCard(readStructured(reply, cardOutputSchema)),
    };
  }
}

/** The parts of the corpus that a new build would read: those no build has notes on yet. */
export async function partsToRead(
  workspace: Workspace,
  persona: HistoricalPersona,
): Promise<ReadingTask[]> {
  const earlier = await notesOfEarlierBuilds(workspace, persona);
  return planReading(persona.corpus.documents).filter(
    (task) => !earlier.has(readingFingerprint(persona.definition, task)),
  );
}

/** The notes of every build of a persona so far, by the mark of what the model was asked. */
async function notesOfEarlierBuilds(
  workspace: Workspace,
  persona: HistoricalPersona,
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
  persona: HistoricalPersona,
  tasks: readonly ReadingTask[],
): Promise<number> {
  const counts = await mapWithLimit(tasks, REQUESTS_AT_A_TIME, (task) =>
    gateway.countInputTokens(readingRequest(persona.definition, task)),
  );
  return counts.reduce((total, count) => total + count, 0);
}

function filesOf(workspace: Workspace, persona: HistoricalPersona, buildId: string): BuildFiles {
  return new BuildFiles(buildPaths(personaPaths(workspace, persona.definition.id), buildId));
}
