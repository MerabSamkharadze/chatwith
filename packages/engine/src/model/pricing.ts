import type { CacheLifetime } from './model-request.js';
import type { TokenUsage } from './token-usage.js';

const TOKENS_PER_PRICE_UNIT = 1_000_000;
/** Share of the list price paid for work sent through the batch interface. */
const BATCH_PRICE_FACTOR = 0.5;

/** US dollars per million tokens. */
interface ModelPrice {
  input: number;
  output: number;
  cacheWrite: Record<CacheLifetime, number>;
  cacheRead: number;
}

/** List prices of the models this project runs on, by model id. */
const PRICES: Readonly<Record<string, ModelPrice>> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite: { '5m': 5, '1h': 8 }, cacheRead: 0.2 },
};

/** Cost of one model run in US dollars, or `null` when the model's price is not known here. */
export function costInUsd(usage: TokenUsage, batch: boolean): number | null {
  const price = priceOf(usage.model);
  if (!price) return null;
  const listPrice =
    (usage.inputTokens * price.input +
      usage.cacheWriteTokens['5m'] * price.cacheWrite['5m'] +
      usage.cacheWriteTokens['1h'] * price.cacheWrite['1h'] +
      usage.cacheReadTokens * price.cacheRead +
      usage.outputTokens * price.output) /
    TOKENS_PER_PRICE_UNIT;
  return batch ? listPrice * BATCH_PRICE_FACTOR : listPrice;
}

/** Finds a price by model id; a dated snapshot of a model costs the same as the model. */
function priceOf(model: string): ModelPrice | undefined {
  const id = Object.keys(PRICES).find((known) => model === known || model.startsWith(`${known}-`));
  return id === undefined ? undefined : PRICES[id];
}
