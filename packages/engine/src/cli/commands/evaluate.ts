import { join } from 'node:path';
import type { ConversationMode } from '@marginalia/contract';
import { Evaluation, type EvaluationRun } from '../../eval/evaluation.js';
import { CRITERION_NAMES } from '../../eval/judge.js';
import { loadQuestions, type Question } from '../../eval/question.js';
import { averageScores, renderReport } from '../../eval/report.js';
import { writeJson, writeText } from '../../files.js';
import type { ModelGateway } from '../../model/model-gateway.js';
import type { UsageLedger } from '../../model/usage-ledger.js';
import { summarizeUsage } from '../../model/usage-ledger.js';
import type { ReadyPersonaSnapshot } from '../../persona/persona-library.js';
import { timestampId } from '../../timestamp-id.js';
import type { Workspace } from '../../workspace.js';
import { dollars, table } from '../format.js';

/** Folder of the workspace's data in which evaluation runs are kept. */
const EVALUATION_FOLDER = 'eval';
/** Purposes under which an evaluation books its model calls. */
const EVALUATION_PURPOSE_PREFIX = 'eval.';

export interface EvaluateOptions {
  category?: Question['category'];
  mode?: ConversationMode;
  /** Put at most this many questions. */
  limit?: number;
  /** Whether a model assesses the replies, besides the automatic checks. */
  assess: boolean;
}

/** Puts the question bank to a persona, keeps the run and shows its outcome. */
export async function runEvaluation(
  gateway: ModelGateway,
  ledger: UsageLedger,
  workspace: Workspace,
  persona: ReadyPersonaSnapshot,
  options: EvaluateOptions,
): Promise<void> {
  const personaId = persona.definition.id;
  const questions = (await loadQuestions(workspace, personaId))
    .filter((question) => !options.category || question.category === options.category)
    .filter((question) => !options.mode || question.mode === options.mode)
    .slice(0, options.limit);
  console.log(`Questions put to ${personaId}: ${questions.length}…`);

  const run = await new Evaluation(gateway, persona).run(questions, { assess: options.assess });

  const folder = join(
    workspace.dataDir,
    EVALUATION_FOLDER,
    personaId,
    timestampId(new Date(run.startedAt)),
  );
  await writeJson(join(folder, 'run.json'), run);
  await writeText(join(folder, 'report.md'), renderReport(run));
  showOutcome(run);
  console.log(`\nCost of this run: ${await costOf(run, ledger)}`);
  console.log(`Every exchange in full: ${join(folder, 'report.md')}`);
}

function showOutcome({ results }: EvaluationRun): void {
  const unanswered = results.filter((result) => result.failure !== null).length;
  const findings = results.flatMap((result) => result.findings);
  console.log(`Exchanges: ${results.length}. Without a full reply: ${unanswered}.`);
  const byCheck = Map.groupBy(findings, (finding) => finding.check);
  for (const [check, found] of byCheck) console.log(`  ${check}: ${found.length}`);
  const scores = averageScores(results);
  if (scores) {
    console.log('');
    console.log(table(CRITERION_NAMES.map((name) => [name, scores[name].toFixed(1)])));
  }
}

async function costOf(run: EvaluationRun, ledger: UsageLedger): Promise<string> {
  const entries = (await ledger.entries()).filter(
    (entry) => entry.at >= run.startedAt && entry.purpose.startsWith(EVALUATION_PURPOSE_PREFIX),
  );
  const { total } = summarizeUsage(entries);
  const unpriced =
    total.unpricedRuns > 0 ? ` (calls without a known price: ${total.unpricedRuns})` : '';
  return `${dollars(total.costUsd)}${unpriced}`;
}
