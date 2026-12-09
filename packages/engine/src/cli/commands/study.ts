import type { ModelGateway } from '../../model/model-gateway.js';
import { MODEL_SETTINGS } from '../../model/model-settings.js';
import { costInUsd } from '../../model/pricing.js';
import type { PersonaSnapshot } from '../../persona/persona-library.js';
import { planReading, type ReadingTask } from '../../study/reading-notes.js';
import { partsToRead, readingInputTokens, Study, type ReadingResult } from '../../study/study.js';
import type { Workspace } from '../../workspace.js';
import { count, dollars } from '../format.js';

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
 * Takes a build of a persona as far as it can go in one run: reads what is
 * unread, then writes the facet reports, the character study, the passages
 * and the card.
 */
export async function runStudy(
  gateway: ModelGateway,
  workspace: Workspace,
  persona: PersonaSnapshot,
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
    report('Parts collected from the batch', await study.collectReading());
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
  if (unread.length > 0) report('Parts read', await study.read(unread));

  const remaining = (await study.unread()).length;
  if (remaining > 0) {
    console.log(`Parts still unread: ${remaining}. Continue: ${again}`);
    return;
  }

  const status = await study.status();
  if (!status.facetReports) {
    const { written, unverified, failures } = await study.writeFacetReports();
    console.log(`Reports written on the facets of the character: ${written}.`);
    reportUnverified(unverified);
    for (const { facet, part, reason } of failures) {
      console.log(`  Not written: ${facet}, part ${part}: ${reason}`);
    }
    if (failures.length > 0) {
      console.log(`Reports still to write: ${failures.length}. Continue: ${again}`);
      return;
    }
  }
  if (!status.profile) {
    const unverified = await study.writeProfile();
    console.log('Wrote the character study.');
    reportUnverified(unverified);
  }
  if (!status.exemplars) {
    console.log(`Passages chosen to show the manner: ${(await study.selectExemplars()).length}.`);
  }
  if (!status.card) {
    await study.writeCard();
    console.log('Wrote the card and the openings.');
  }
  console.log(
    `\nThe build is complete. Read personas/${personaId}/builds/${study.buildId}/profile.md, then make it the one people talk to:\n  pnpm engine activate ${personaId} ${study.buildId}`,
  );
}

function reportUnverified(quotations: readonly string[]): void {
  for (const quotation of quotations) {
    console.log(`  Quotation that is not in the corpus: «${quotation}»`);
  }
}

/** Says how large the reading of the given parts is, without reading them. */
async function estimate(
  gateway: ModelGateway,
  persona: PersonaSnapshot,
  unread: readonly ReadingTask[],
): Promise<void> {
  if (unread.length === 0) {
    console.log('Nothing is left to read.');
    return;
  }
  const { model } = MODEL_SETTINGS.readingNotes;
  const inputTokens = await readingInputTokens(gateway, persona, unread);
  const usage = {
    model,
    inputTokens,
    cacheWriteTokens: { '5m': 0, '1h': 0 },
    cacheReadTokens: 0,
    outputTokens: 0,
  };
  const now = costInUsd(usage, false);
  const asBatch = costInUsd(usage, true);
  console.log(`Parts to read: ${unread.length}. Tokens of input: ${count(inputTokens)}.`);
  if (now !== null && asBatch !== null) {
    console.log(`Input costs ${dollars(now)} read now, ${dollars(asBatch)} as a batch.`);
  }
  console.log(
    'The notes the model writes cost more than the reading and cannot be known in advance: read a few parts with --limit, then look at `pnpm engine usage`.',
  );
}

function report(done: string, { read, dropped, failures }: ReadingResult): void {
  console.log(`${done}: ${read}. Quotations left out as not in the text: ${dropped}.`);
  for (const { documentId, part, reason } of failures) {
    console.log(`  Not read: ${documentId}, part ${part}: ${reason}`);
  }
}
