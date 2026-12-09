import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';
import { readTextIfPresent } from '../files.js';
import { costInUsd } from './pricing.js';
import type { TokenUsage } from './token-usage.js';

const usageEntrySchema = z.object({
  at: z.iso.datetime(),
  purpose: z.string(),
  batch: z.boolean(),
  model: z.string(),
  inputTokens: z.number(),
  cacheWriteTokens: z.object({ '5m': z.number(), '1h': z.number() }),
  cacheReadTokens: z.number(),
  outputTokens: z.number(),
  costUsd: z.number().nullable(),
});

/** One billed model run. */
export type UsageEntry = z.infer<typeof usageEntrySchema>;

/** Where a model gateway reports what its calls cost. */
export interface UsageRecorder {
  record(purpose: string, runs: readonly TokenUsage[], batch: boolean): Promise<void>;
}

/** Append-only record of every billed model run, one JSON document per line. */
export class UsageLedger implements UsageRecorder {
  constructor(private readonly file: string) {}

  async record(purpose: string, runs: readonly TokenUsage[], batch: boolean): Promise<void> {
    if (runs.length === 0) return;
    const at = new Date().toISOString();
    const lines = runs.map((usage) => {
      const entry: UsageEntry = { at, purpose, batch, ...usage, costUsd: costInUsd(usage, batch) };
      return `${JSON.stringify(entry)}\n`;
    });
    await mkdir(dirname(this.file), { recursive: true });
    await appendFile(this.file, lines.join(''), 'utf8');
  }

  async entries(): Promise<UsageEntry[]> {
    const text = await readTextIfPresent(this.file);
    if (text === null) return [];
    return text
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => usageEntrySchema.parse(JSON.parse(line)));
  }
}

/** Totals of a set of ledger entries. */
export interface UsageTotals {
  runs: number;
  inputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  costUsd: number;
  /** Runs whose model has no known price; their cost is not in `costUsd`. */
  unpricedRuns: number;
}

export interface UsageSummary {
  total: UsageTotals;
  byPurpose: Record<string, UsageTotals>;
}

export function summarizeUsage(entries: readonly UsageEntry[]): UsageSummary {
  const total = emptyTotals();
  const byPurpose: Record<string, UsageTotals> = {};
  for (const entry of entries) {
    addTo(total, entry);
    addTo((byPurpose[entry.purpose] ??= emptyTotals()), entry);
  }
  return { total, byPurpose };
}

function emptyTotals(): UsageTotals {
  return {
    runs: 0,
    inputTokens: 0,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    unpricedRuns: 0,
  };
}

function addTo(totals: UsageTotals, entry: UsageEntry): void {
  totals.runs += 1;
  totals.inputTokens += entry.inputTokens;
  totals.cacheWriteTokens += entry.cacheWriteTokens['5m'] + entry.cacheWriteTokens['1h'];
  totals.cacheReadTokens += entry.cacheReadTokens;
  totals.outputTokens += entry.outputTokens;
  if (entry.costUsd === null) totals.unpricedRuns += 1;
  else totals.costUsd += entry.costUsd;
}
