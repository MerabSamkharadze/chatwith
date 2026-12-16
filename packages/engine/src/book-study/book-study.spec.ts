import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ModelUnavailableError } from '../model/model-error.js';
import {
  bookStudying,
  createTemporarySampleWorkspace,
  ELENE_SAYS,
  messageTextAt,
  SAMPLE_WORK_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { writeWorkText } from '../work/chapter-text.js';
import { loadWork, type Work } from '../work/work.js';
import { workPaths } from '../work/work-paths.js';
import { bookReadingInputTokens, BookStudy } from './book-study.js';

describe('BookStudy', () => {
  let sample: TemporarySampleWorkspace;
  let work: Work;
  let gateway: ScriptedGateway;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace();
    work = await loadWork(sample.workspace, SAMPLE_WORK_ID);
    gateway = new ScriptedGateway(bookStudying);
  });

  afterEach(() => sample.remove());

  it('reads every part, keeps only what stands in the book, and makes the cast', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);
    expect(await study.status()).toEqual({
      unread: 3,
      parts: 3,
      batchPending: false,
      cast: 'missing',
    });

    const result = await study.read(await study.unread());
    const made = await study.writeCast();
    const { notes } = await study.finished();

    expect(result).toEqual({ read: 3, dropped: 2, failures: [] });
    expect(notes.map((item) => item.chapterId)).toEqual(['c01', 'c02', 'c03']);
    expect(notes[2]?.lines).toEqual([
      { character: 'ელენე', kind: 'speech', register: 'warm', text: ELENE_SAYS },
    ]);
    expect(made.characters).toEqual([
      expect.objectContaining({ id: 'elene', lines: 1, observations: 1, chapters: 3 }),
      expect.objectContaining({ id: 'niko', lines: 0, observations: 0, chapters: 3 }),
    ]);
    expect(await study.status()).toMatchObject({ unread: 0, cast: 'current' });
  });

  it('shows the cast model every name the notes use, part by part', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);
    await study.read(await study.unread());

    await study.writeCast();

    const asked = gateway.requests.find((request) => request.purpose === 'book.cast');
    const text = messageTextAt(asked, 0);
    expect(text).toContain('<part chapter="c01" part="1 of 1" narrator="ნიკო">');
    expect(text).toContain('ექიმი ელენე');
  });

  it('reads again only a chapter that changed, and marks the cast as made from older notes', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);
    await study.read(await study.unread());
    await study.writeCast();
    const paths = workPaths(sample.workspace, SAMPLE_WORK_ID);
    const chapters = work.chapters.map(({ title, text }, index) =>
      index === 1 ? `# ${title}\n\nთავი შეიცვალა.` : `# ${title}\n\n${text}`,
    );
    await writeWorkText(paths, chapters.join('\n'));
    const changed = new BookStudy(
      gateway,
      sample.workspace,
      await loadWork(sample.workspace, SAMPLE_WORK_ID),
    );

    const unread = await changed.unread();

    expect(unread.map((task) => task.chapter.id)).toEqual(['c02']);
    expect(await changed.status()).toMatchObject({ unread: 1, cast: 'stale' });
    await expect(changed.finished()).rejects.toThrow(
      '1 parts of sample-book have not been read yet',
    );
  });

  it('is not finished while the cast is missing', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);
    await study.read(await study.unread());

    await expect(study.finished()).rejects.toThrow('The cast of sample-book is not made');
  });

  it('leaves a part that could not be read for a later run', async () => {
    const busy = new ScriptedGateway((request) =>
      messageTextAt(request, 0).includes('id="c02"')
        ? new ModelUnavailableError('busy')
        : bookStudying(request),
    );
    const study = new BookStudy(busy, sample.workspace, work);

    const result = await study.read(await study.unread());

    expect(result).toMatchObject({
      read: 2,
      failures: [{ textId: 'c02', part: 1, reason: 'busy' }],
    });
    expect((await study.unread()).map((task) => task.chapter.id)).toEqual(['c02']);
  });

  it('reads through a batch and collects the notes afterwards', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);

    await study.submitReading(await study.unread());
    expect(await study.status()).toMatchObject({ batchPending: true });
    expect(await study.batchProgress()).toMatchObject({ ended: true, succeeded: 3 });
    const result = await study.collectReading();

    expect(result).toMatchObject({ read: 3, failures: [] });
    expect(await study.status()).toMatchObject({ unread: 0, batchPending: false });
  });

  it('refuses a cast whose ids cannot name a file or are given twice', async () => {
    const careless = new ScriptedGateway((request) =>
      request.purpose === 'book.cast'
        ? JSON.stringify({
            characters: [
              { id: 'Elene', name: 'ელენე', names: [], description: '' },
              { id: 'niko', name: 'ნიკო', names: [], description: '' },
              { id: 'niko', name: 'ნიკო', names: [], description: '' },
            ],
          })
        : bookStudying(request),
    );
    const study = new BookStudy(careless, sample.workspace, work);
    await study.read(await study.unread());

    await expect(study.writeCast()).rejects.toThrow('unfit or repeated: Elene, niko');
  });

  it('sizes the reading without asking the model anything', async () => {
    const study = new BookStudy(gateway, sample.workspace, work);
    const unread = await study.unread();

    const size = await bookReadingInputTokens(gateway, work, unread);

    expect(size).toBeGreaterThan(work.chapters.reduce((total, { text }) => total + text.length, 0));
    expect(gateway.requests).toHaveLength(0);
  });
});
