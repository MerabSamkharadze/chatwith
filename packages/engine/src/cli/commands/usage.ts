import { summarizeUsage, type UsageLedger, type UsageTotals } from '../../model/usage-ledger.js';
import { count, dollars, table } from '../format.js';

/** Shows what the model calls recorded in the ledger have cost, by purpose. */
export async function showUsage(ledger: UsageLedger): Promise<void> {
  const { total, byPurpose } = summarizeUsage(await ledger.entries());
  const row = (label: string, totals: UsageTotals): string[] => [
    label,
    count(totals.runs),
    count(totals.inputTokens),
    count(totals.cacheWriteTokens),
    count(totals.cacheReadTokens),
    count(totals.outputTokens),
    dollars(totals.costUsd),
  ];
  console.log(
    table([
      ['purpose', 'calls', 'input', 'stored', 're-read', 'output', 'cost'],
      ...Object.entries(byPurpose).map(([purpose, totals]) => row(purpose, totals)),
      row('total', total),
    ]),
  );
  if (total.unpricedRuns > 0) {
    console.log(
      `\nCalls on a model without a known price, left out of the cost: ${total.unpricedRuns}.`,
    );
  }
}
