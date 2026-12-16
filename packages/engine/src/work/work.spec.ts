import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createTemporarySampleWorkspace,
  ELENE_SAYS,
  SAMPLE_BOOK_TEXT,
  SAMPLE_WORK_ID,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { readJson, writeJson } from '../files.js';
import { cutIntoChapters, writeWorkText } from './chapter-text.js';
import { loadWork, workDefinitionSchema } from './work.js';
import { workPaths } from './work-paths.js';

describe('cutIntoChapters', () => {
  it('cuts a prepared text at its headings and keeps the wording of every chapter', () => {
    const chapters = cutIntoChapters(
      '# One\n\nFirst line.\r\n\r\nSecond line.\n\n#  Two  \nLast.\n',
    );

    expect(chapters).toEqual([
      { title: 'One', text: 'First line.\n\nSecond line.\n' },
      { title: 'Two', text: 'Last.\n' },
    ]);
  });

  it('refuses a text that does not begin with a heading', () => {
    expect(() => cutIntoChapters('A preface.\n\n# One\nText.')).toThrow('must begin');
  });

  it('refuses a chapter without text', () => {
    expect(() => cutIntoChapters('# One\n\n# Two\nText.')).toThrow('"One" has no text');
  });

  it('takes a hash inside a line for text, not for a heading', () => {
    expect(cutIntoChapters('# One\nNumber #5 and\n#not a heading')).toEqual([
      { title: 'One', text: 'Number #5 and\n#not a heading\n' },
    ]);
  });
});

describe('Work', () => {
  let sample: TemporarySampleWorkspace;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace();
  });

  afterEach(() => sample.remove());

  it('reads the chapters of a book in their order, named by their position', async () => {
    const work = await loadWork(sample.workspace, SAMPLE_WORK_ID);

    expect(work.chapters.map(({ id, title }) => ({ id, title }))).toEqual([
      { id: 'c01', title: 'პირველი თავი' },
      { id: 'c02', title: 'მეორე თავი' },
      { id: 'c03', title: 'მესამე თავი' },
    ]);
    expect(work.get('c03').text).toContain(ELENE_SAYS);
    expect(() => work.get('c04')).toThrow('Unknown chapter');
  });

  it('finds the words of the book, whatever quotation marks and spaces they are given in', async () => {
    const work = await loadWork(sample.workspace, SAMPLE_WORK_ID);

    expect(work.hasPassage(`  ${ELENE_SAYS.replaceAll(' ', '  ')}`)).toBe(true);
    expect(work.hasPassage('ეს სიტყვები წიგნში არ წერია.')).toBe(false);
  });

  it('is marked anew when a chapter changes, and replaces the chapters it had', async () => {
    const paths = workPaths(sample.workspace, SAMPLE_WORK_ID);
    const before = await loadWork(sample.workspace, SAMPLE_WORK_ID);

    await writeWorkText(paths, '# ერთადერთი თავი\n\nსხვა ტექსტი.\n');
    const after = await loadWork(sample.workspace, SAMPLE_WORK_ID);

    expect(after.fingerprint).not.toBe(before.fingerprint);
    expect(after.chapters.map((chapter) => chapter.id)).toEqual(['c01']);
    await writeWorkText(paths, SAMPLE_BOOK_TEXT);
    expect((await loadWork(sample.workspace, SAMPLE_WORK_ID)).fingerprint).toBe(before.fingerprint);
  });

  it('refuses a description that names another work', async () => {
    const { definitionFile } = workPaths(sample.workspace, SAMPLE_WORK_ID);
    const definition = await readJson(definitionFile, workDefinitionSchema);
    await writeJson(definitionFile, { ...definition, id: 'another-book' });

    await expect(loadWork(sample.workspace, SAMPLE_WORK_ID)).rejects.toThrow('"another-book"');
  });
});
