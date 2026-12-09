import { describe, expect, it } from 'vitest';
import { costInUsd } from './pricing.js';
import type { TokenUsage } from './token-usage.js';

const usage: TokenUsage = {
  model: 'claude-opus-5-5',
  inputTokens: 1_000_000,
  cacheWriteTokens: { '5m': 1_000_000, '1h': 1_000_000 },
  cacheReadTokens: 1_000_000,
  outputTokens: 1_000_000,
};

describe('costInUsd', () => {
  it('adds up every kind of token at its own price', () => {
    expect(costInUsd(usage, false)).toBeCloseTo(4 + 5 + 8 + 0.2 + 20);
  });

  it('halves the price of batch work', () => {
    expect(costInUsd(usage, true)).toBeCloseTo((4 + 5 + 8 + 0.2 + 20) / 2);
  });

  it('prices a dated snapshot like the model itself', () => {
    expect(costInUsd({ ...usage, model: 'claude-opus-5-5-20261101' }, false)).not.toBeNull();
  });

  it('does not guess the price of an unknown model', () => {
    expect(costInUsd({ ...usage, model: 'some-other-model' }, false)).toBeNull();
  });
});
