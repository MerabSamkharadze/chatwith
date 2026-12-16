import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTemporarySampleWorkspace,
  ELENE_SAYS,
  SAMPLE_WORK_ID,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { loadWork, type Work } from '../work/work.js';
import { BookTools, MAX_FINDINGS } from './book-tools.js';

describe('BookTools', () => {
  let sample: TemporarySampleWorkspace;
  let work: Work;
  let tools: BookTools;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    work = await loadWork(sample.workspace, SAMPLE_WORK_ID);
    tools = new BookTools(work);
  });

  afterAll(() => sample.remove());

  it('offers the chapters of the book by their ids', () => {
    const [open] = tools.definitions;

    expect(tools.definitions.map((tool) => tool.name)).toEqual(['open_chapter', 'find_in_book']);
    expect(open?.input.safeParse({ chapter_id: 'c03' }).success).toBe(true);
    expect(open?.input.safeParse({ chapter_id: 'c04' }).success).toBe(false);
  });

  it('opens a chapter whole', () => {
    const call = { id: 'call-1', name: 'open_chapter', input: { chapter_id: 'c03' } };
    const result = tools.run(call);

    expect(result).toMatchObject({ call, failed: false });
    expect(result.content).toContain('<chapter id="c03" title="მესამე თავი">');
    expect(result.content).toContain(ELENE_SAYS);
  });

  it('finds a phrase whatever its marks and spacing, and says in which chapter it stands', () => {
    const result = tools.run({
      id: 'call-2',
      name: 'find_in_book',
      input: { phrase: 'კარგი   მეზობელი' },
    });

    expect(result.failed).toBe(false);
    expect(result.content).toContain('stands in 1 passage.');
    expect(result.content).toContain('<passage chapter="c03" title="მესამე თავი">');
    expect(result.content).toContain('ნახევარი ოჯახია');
  });

  it('shows a phrase found in many passages only so many times', () => {
    const result = tools.run({ id: 'call-3', name: 'find_in_book', input: { phrase: 'ე' } });
    const shown = result.content.match(/<passage /g) ?? [];

    expect(shown.length).toBeLessThanOrEqual(MAX_FINDINGS);
    expect(result.content).toMatch(/stands in \d+ passages/);
  });

  it('says plainly when the book does not have the words', () => {
    const call = { id: 'call-4', name: 'find_in_book', input: { phrase: 'ლონდონი' } };
    const result = tools.run(call);

    expect(result).toEqual({
      call,
      content: 'No passage of the book has "ლონდონი".',
      failed: false,
    });
  });

  it('fails a call it cannot carry out, so the model can try again', () => {
    expect(tools.run({ id: 'a', name: 'open_chapter', input: { chapter_id: 'c09' } }).failed).toBe(
      true,
    );
    expect(tools.run({ id: 'b', name: 'find_in_book', input: { phrase: ' ' } }).failed).toBe(true);
    expect(tools.run({ id: 'c', name: 'read_aloud', input: {} })).toMatchObject({
      content: 'There is no tool named read_aloud.',
      failed: true,
    });
  });
});
