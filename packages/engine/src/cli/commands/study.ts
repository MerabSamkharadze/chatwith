import type { ModelGateway } from '../../model/model-gateway.js';
import { MODEL_SETTINGS } from '../../model/model-settings.js';
import { CharacterStudy } from '../../character-study/character-study.js';
import type {
  CharacterPersona,
  HistoricalPersona,
  PersonaSnapshot,
} from '../../persona/persona-library.js';
import type { BuildSteps } from '../../study/build-steps.js';
import { planReading, type ReadingTask } from '../../study/reading-notes.js';
import { partsToRead, readingInputTokens, Study } from '../../study/study.js';
import type { Workspace } from '../../workspace.js';
import { reportReading, reportReadingEstimate } from './reading-report.js';

export interface StudyOptions {
  /** A build to take up again; a new one is begun when absent. */
  buildId?: string;
  /** Send the reading as a batch at half the price, to be collected by a later run. */
  batch: boolean;
  /** Read at most this many parts in this run. */
  limit?: number;
  /** Only say how large the remaining reading is. */
  estimate: boolean;
}

/**
 * Takes a build of a persona as far as it can go in one run: for a person from
 * history it reads what is unread, then writes the facet reports, the
 * character study, the passages and the card; a character of a book has no
 * reading of its own and goes straight to the reports.
 */
export function runStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  persona: PersonaSnapshot,
  options: StudyOptions,
): Promise<void> {
  return persona.kind === 'historical'
    ? runHistoricalStudy(gateway, workspace, persona, options)
    : runCharacterStudy(gateway, workspace, persona, options);
}

async function runCharacterStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  persona: CharacterPersona,
  options: StudyOptions,
): Promise<void> {
  const { id } = persona.definition;
  if (options.estimate) {
    console.log(
      `A character has no reading of its own: it is built from the study of its book. Size that reading with: pnpm engine book-study ${persona.work.id} --estimate`,
    );
    return;
  }
  const study = options.buildId
    ? await CharacterStudy.resume(gateway, workspace, persona, options.buildId)
    : await CharacterStudy.begin(gateway, workspace, persona);
  console.log(`Build ${study.buildId}`);
  const again = `pnpm engine study ${id} --build ${study.buildId}`;
  if (await runBuildSteps(study.steps, again)) reportComplete(id, study.buildId);
}

async function runHistoricalStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  persona: HistoricalPersona,
  options: StudyOptions,
): Promise<void> {
  if (options.estimate && !options.buildId) {
    // Nothing is begun for an estimate.
    const toRead = await partsToRead(workspace, persona);
    return estimate(gateway, persona, toRead.slice(0, options.limit));
  }
  const personaId = persona.definition.id;
  const study = options.buildId
    ? await Study.resume(gateway, workspace, persona, options.buildId)
    : await Study.begin(gateway, workspace, persona);
  const again = `pnpm engine study ${personaId} --build ${study.buildId}`;
  console.log(`Build ${study.buildId}`);

  const progress = await study.batchProgress();
  if (progress) {
    if (!progress.ended) {
      console.log(
        `The batch is still being processed; parts to go: ${progress.processing}. Later: ${again}`,
      );
      return;
    }
    reportReading('Parts collected from the batch', await study.collectReading());
  }

  const allUnread = await study.unread();
  const planned = planReading(persona.corpus.documents).length;
  console.log(`Parts of the corpus still unread: ${allUnread.length} of ${planned}.`);
  const unread = allUnread.slice(0, options.limit);
  if (options.estimate) return estimate(gateway, persona, unread);
  if (unread.length > 0 && options.batch) {
    await study.submitReading(unread);
    console.log(`Parts sent as a batch: ${unread.length}. Collect them later: ${again}`);
    return;
  }
  if (unread.length > 0) reportReading('Parts read', await study.read(unread));

  const remaining = (await study.unread()).length;
  if (remaining > 0) {
    console.log(`Parts still unread: ${remaining}. Continue: ${again}`);
    return;
  }
  if (await runBuildSteps(study.steps, again)) {
    reportComplete(personaId, study.buildId);
  }
}

/**
 * Runs the steps that follow the reading, as far as they go. Gives whether the
 * build is complete; when a report could not be written, it says how to go on.
 */
export async function runBuildSteps<F extends string>(
  steps: BuildSteps<F>,
  again: string,
): Promise<boolean> {
  const status = await steps.status(true);
  if (!status.facetReports) {
    const { written, unverified, failures } = await steps.writeFacetReports();
    console.log(`Reports written on the facets of the character: ${written}.`);
    reportUnverified(unverified);
    for (const { facet, part, reason } of failures) {
      console.log(`  Not written: ${facet}, part ${part}: ${reason}`);
    }
    if (failures.length > 0) {
      console.log(`Reports still to write: ${failures.length}. Continue: ${again}`);
      return false;
    }
  }
  if (!status.profile) {
    const unverified = await steps.writeProfile();
    console.log('Wrote the character study.');
    reportUnverified(unverified);
  }
  if (!status.exemplars) {
    console.log(`Passages chosen to show the manner: ${(await steps.selectExemplars()).length}.`);
  }
  if (!status.card) {
    await steps.writeCard();
    console.log('Wrote the card and the openings.');
  }
  return true;
}

/** Says where a complete build is, and how to make it the one people talk to. */
export function reportComplete(personaId: string, buildId: string): void {
  console.log(
    `\nThe build is complete. Read personas/${personaId}/builds/${buildId}/profile.md, then make it the one people talk to:\n  pnpm engine activate ${personaId} ${buildId}`,
  );
}

function reportUnverified(quotations: readonly string[]): void {
  for (const quotation of quotations) {
    console.log(`  Quotation that is not in the source: «${quotation}»`);
  }
}

/** Says how large the reading of the given parts is, without reading them. */
async function estimate(
  gateway: ModelGateway,
  persona: HistoricalPersona,
  unread: readonly ReadingTask[],
): Promise<void> {
  if (unread.length === 0) {
    console.log('Nothing is left to read.');
    return;
  }
  const inputTokens = await readingInputTokens(gateway, persona, unread);
  reportReadingEstimate(unread.length, inputTokens, MODEL_SETTINGS.readingNotes.model);
}
