import type { ToolCall } from '../model/model-request.js';
import type { EvaluationRun, ExchangeResult } from './evaluation.js';
import type { Criterion } from './judge.js';

const SCORE_DIGITS = 1;

/** The average score on each count, in the order of the counts. */
export type AverageScores = [Criterion, number][];

/**
 * The average score on each of the counts over the exchanges that were
 * assessed on it; `null` when none was.
 */
export function averageScores(
  results: readonly ExchangeResult[],
  criteria: readonly Criterion[],
): AverageScores | null {
  const assessed = results.flatMap((result) => (result.assessment ? [result.assessment] : []));
  if (assessed.length === 0) return null;
  return criteria.map((name) => {
    const scores = assessed.flatMap((assessment) => assessment[name] ?? []);
    const total = scores.reduce((sum, value) => sum + value, 0);
    return [name, total / scores.length];
  });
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
    scoreTable(results, run.criteria),
    '',
    '## Exchanges',
    '',
    ...results.flatMap((result) => renderExchange(result, run.criteria)),
  ];
  return `${lines.join('\n')}\n`;
}

function scoreTable(results: readonly ExchangeResult[], criteria: readonly Criterion[]): string {
  const groups = Map.groupBy(results, (result) => result.question.category);
  const rows = [...groups, ['all', [...results]] as const].flatMap(([label, group]) => {
    const scores = averageScores(group, criteria);
    if (!scores) return [];
    const cells = scores.map(([, average]) => average.toFixed(SCORE_DIGITS));
    return [`| ${label} | ${group.length} | ${cells.join(' | ')} |`];
  });
  if (rows.length === 0) return 'No exchange was assessed.';
  return [
    `| category | exchanges | ${criteria.join(' | ')} |`,
    `| --- | --- | ${criteria.map(() => '---').join(' | ')} |`,
    ...rows,
  ].join('\n');
}

function renderExchange(
  { question, greeting, replies, toolCalls, failure, findings, assessment }: ExchangeResult,
  criteria: readonly Criterion[],
): string[] {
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
    const calls = toolCalls[index] ?? [];
    if (calls.length > 0) lines.push(`Tools: ${calls.map(describeCall).join('; ')}`, '');
    const reply = replies[index];
    if (reply !== undefined) lines.push(quoted('Reply', reply), '');
  });
  if (failure !== null) lines.push(`No reply: ${failure}.`, '');
  for (const { check, detail } of findings) lines.push(`- Finding (${check}): ${detail}`);
  if (findings.length > 0) lines.push('');
  if (assessment) {
    lines.push(criteria.map((name) => `${name} ${assessment[name]}`).join(', '), '');
    for (const problem of assessment.problems) lines.push(`- Problem: ${problem}`);
    lines.push('', assessment.verdict, '');
  }
  return lines;
}

function describeCall({ name, input }: ToolCall): string {
  return `${name} ${JSON.stringify(input)}`;
}

function quoted(label: string, text: string): string {
  return [`**${label}**`, '', ...text.split('\n').map((line) => `> ${line}`)].join('\n');
}
