import type { EvaluationRun, ExchangeResult } from './evaluation.js';
import { CRITERION_NAMES, type Criterion } from './judge.js';

const SCORE_DIGITS = 1;

/** Average score on each count over the exchanges that were assessed; `null` when none was. */
export function averageScores(
  results: readonly ExchangeResult[],
): Record<Criterion, number> | null {
  const assessed = results.flatMap((result) => (result.assessment ? [result.assessment] : []));
  if (assessed.length === 0) return null;
  const average = (name: Criterion): number =>
    assessed.reduce((total, assessment) => total + assessment[name], 0) / assessed.length;
  return Object.fromEntries(CRITERION_NAMES.map((name) => [name, average(name)])) as Record<
    Criterion,
    number
  >;
}

/** The run as a page to read: totals first, then every exchange in full. */
export function renderReport(run: EvaluationRun): string {
  const { results } = run;
  const failed = results.filter((result) => result.failure !== null);
  const withFindings = results.filter((result) => result.findings.length > 0);
  const lines = [
    `# Evaluation of ${run.personaId}`,
    '',
    `Build ${run.buildId}; run from ${run.startedAt} to ${run.finishedAt}.`,
    '',
    `Exchanges: ${results.length}. Without a full reply: ${failed.length}. With automatic findings: ${withFindings.length}.`,
    '',
    '## Scores',
    '',
    scoreTable(results),
    '',
    '## Exchanges',
    '',
    ...results.flatMap(renderExchange),
  ];
  return `${lines.join('\n')}\n`;
}

function scoreTable(results: readonly ExchangeResult[]): string {
  const groups = Map.groupBy(results, (result) => result.question.category);
  const rows = [...groups, ['all', [...results]] as const].flatMap(([label, group]) => {
    const scores = averageScores(group);
    if (!scores) return [];
    const cells = CRITERION_NAMES.map((name) => scores[name].toFixed(SCORE_DIGITS));
    return [`| ${label} | ${group.length} | ${cells.join(' | ')} |`];
  });
  if (rows.length === 0) return 'No exchange was assessed.';
  return [
    `| category | exchanges | ${CRITERION_NAMES.join(' | ')} |`,
    `| --- | --- | ${CRITERION_NAMES.map(() => '---').join(' | ')} |`,
    ...rows,
  ].join('\n');
}

function renderExchange({
  question,
  greeting,
  replies,
  failure,
  findings,
  assessment,
}: ExchangeResult): string[] {
  const lines = [
    `### ${question.id}`,
    '',
    `${question.category}; ${question.mode}; ${question.language}. ${question.lookFor}`,
    '',
    quoted('Greeting', greeting),
    '',
  ];
  question.letters.forEach((letter, index) => {
    lines.push(quoted('Letter', letter), '');
    const reply = replies[index];
    if (reply !== undefined) lines.push(quoted('Reply', reply), '');
  });
  if (failure !== null) lines.push(`No reply: ${failure}.`, '');
  for (const { check, detail } of findings) lines.push(`- Finding (${check}): ${detail}`);
  if (findings.length > 0) lines.push('');
  if (assessment) {
    lines.push(CRITERION_NAMES.map((name) => `${name} ${assessment[name]}`).join(', '), '');
    for (const problem of assessment.problems) lines.push(`- Problem: ${problem}`);
    lines.push('', assessment.verdict, '');
  }
  return lines;
}

function quoted(label: string, text: string): string {
  return [`**${label}**`, '', ...text.split('\n').map((line) => `> ${line}`)].join('\n');
}
