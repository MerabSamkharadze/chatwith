import { describe, expect, it } from 'vitest';
import { mapWithLimit } from './concurrency.js';

/** Lets every task that is already running reach its next step. */
const nextTurn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

describe('mapWithLimit', () => {
  it('gives the results in the order of the items, whichever finishes first', async () => {
    const results = await mapWithLimit([3, 1, 2], 3, async (turns) => {
      for (let turn = 0; turn < turns; turn += 1) await nextTurn();
      return turns * 10;
    });

    expect(results).toEqual([30, 10, 20]);
  });

  it('never runs more tasks at a time than the limit', async () => {
    let running = 0;
    let mostAtOnce = 0;

    await mapWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async () => {
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
      await nextTurn();
      running -= 1;
    });

    expect(mostAtOnce).toBe(3);
  });

  it('gives nothing for no items', async () => {
    expect(await mapWithLimit([], 4, async (item) => item)).toEqual([]);
  });
});
