import { costInUsd } from '../../model/pricing.js';
import type { ReadingResult } from '../../study/part-reading.js';
import { count, dollars } from '../format.js';

/** Says how many parts were read, how many quotations were left out, and which parts failed. */
export function reportReading(done: string, { read, dropped, failures }: ReadingResult): void {
  console.log(`${done}: ${read}. Quotations left out as not in the text: ${dropped}.`);
  for (const { textId, part, reason } of failures) {
    console.log(`  Not read: ${textId}, part ${part}: ${reason}`);
  }
}

/** Says what the input of reading some parts costs, read now and as a batch. */
export function reportReadingEstimate(parts: number, inputTokens: number, model: string): void {
  const usage = {
    model,
    inputTokens,
    cacheWriteTokens: { '5m': 0, '1h': 0 },
    cacheReadTokens: 0,
    outputTokens: 0,
  };
  const now = costInUsd(usage, false);
  const asBatch = costInUsd(usage, true);
  console.log(`Parts to read: ${parts}. Tokens of input: ${count(inputTokens)}.`);
  if (now !== null && asBatch !== null) {
    console.log(`Input costs ${dollars(now)} read now, ${dollars(asBatch)} as a batch.`);
  }
  console.log(
    'The notes the model writes cost more than the reading and cannot be known in advance: read a few parts with --limit, then look at `pnpm engine usage`.',
  );
}
