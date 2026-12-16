import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeText } from '../files.js';
import { ModelUnavailableError } from '../model/model-error.js';
import { messageText, type ModelRequest } from '../model/model-request.js';
import { isReady, PersonaLibrary, type HistoricalPersona } from '../persona/persona-library.js';
import { personaPaths } from '../persona/persona-paths.js';
import {
  createTemporarySampleWorkspace,
  readSampleHistorical,
  SAMPLE_LETTER_ID,
  SAMPLE_PERSONA_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import type { CardOutput } from './card.js';
import { planReading, type ReadingOutput } from './reading-notes.js';
import { partsToRead, readingInputTokens, Study } from './study.js';

const HIS_WORDS = 'ნამდვილი ხმის წერილში აქ მისი საკუთარი სიტყვები იქნებოდა.';
const NOT_HIS_WORDS = 'ეს სიტყვები ტექსტში არსად წერია.';
const BOTH = { ka: 'ქართულად', en: 'In English' };

const reading: ReadingOutput = {
  summary: 'სანიმუშო ტექსტი.',
  observations: [
    {
      facet: 'manner',
      claim: 'პირდაპირ ლაპარაკობს.',
      speaker: 'author',
      evidence: HIS_WORDS,
      confidence: 'firm',
    },
    {
      facet: 'values',
      claim: 'მოგონილი.',
      speaker: 'author',
      evidence: NOT_HIS_WORDS,
      confidence: 'firm',
    },
  ],
  passages: [
    { register: 'plain', passage: HIS_WORDS },
    { register: 'ironic', passage: NOT_HIS_WORDS },
  ],
  lexicon: [{ expression: 'ნიმუში', gloss: 'მაგალითი' }],
};

const REPORT = `# მანერა\n\nიგი წერს: „${HIS_WORDS}“ [${SAMPLE_LETTER_ID}]`;
const PROFILE = `# პროფილი\n\nიგი წერს: „${HIS_WORDS}“ და თითქოს: „${NOT_HIS_WORDS}“ [${SAMPLE_LETTER_ID}]`;

const card: CardOutput = {
  essence: BOTH,
  voice: BOTH,
  sources: BOTH,
  waiting_lines: [BOTH],
  observer: { greeting: BOTH, starters: [BOTH] },
  his_era: { greeting: BOTH, starters: [BOTH] },
};

/** A model that answers every kind of request of a study. */
function studying(request: ModelRequest): string {
  switch (request.purpose) {
    case 'study.notes':
      return JSON.stringify(reading);
    case 'study.facet':
      return REPORT;
    case 'study.profile':
      return PROFILE;
    case 'study.exemplars':
      return JSON.stringify({ selected: ['p1', 'p99'] });
    case 'study.card':
      return JSON.stringify(card);
    default:
      throw new Error(`Unexpected request: ${request.purpose}`);
  }
}

/** What the model was asked in the requests of one purpose. */
function askedFor(gateway: ScriptedGateway, purpose: string): string[] {
  return gateway.requests
    .filter((request) => request.purpose === purpose)
    .map((request) => request.messages.map(messageText).join('\n'));
}

describe('Study', () => {
  let sample: TemporarySampleWorkspace;
  let library: PersonaLibrary;
  let persona: HistoricalPersona;
  let gateway: ScriptedGateway;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace({ ready: false });
    library = new PersonaLibrary(sample.workspace);
    persona = await readSampleHistorical(sample.workspace);
    gateway = new ScriptedGateway(studying);
  });

  afterEach(() => sample.remove());

  it('reads the corpus, keeps only what is in the texts, and makes a build that can be activated', async () => {
    const study = await Study.begin(gateway, sample.workspace, persona);
    const unread = await study.unread();
    expect(unread).toHaveLength(persona.corpus.documents.length);

    const result = await study.read(unread);
    const reports = await study.steps.writeFacetReports();
    const unverified = await study.steps.writeProfile();
    const exemplars = await study.steps.selectExemplars();
    await study.steps.writeCard();

    expect(result).toEqual({ read: 2, dropped: 6, failures: [] });
    expect(reports).toEqual({ written: 1, unverified: [], failures: [] });
    expect(study.buildId).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/);
    expect(unverified).toEqual([NOT_HIS_WORDS.slice(0, -1)]);
    expect(exemplars).toEqual([
      { id: 'p1', documentId: SAMPLE_LETTER_ID, register: 'plain', passage: HIS_WORDS },
    ]);
    expect(await study.status()).toEqual({
      buildId: study.buildId,
      unread: 0,
      batchPending: false,
      facetReports: true,
      profile: true,
      exemplars: true,
      card: true,
    });

    await library.activate(SAMPLE_PERSONA_ID, study.buildId);
    const built = await library.get(SAMPLE_PERSONA_ID);
    expect(isReady(built) && built.build.manifest.id).toBe(study.buildId);
  });

  it('reports on a facet from the checked observations on it, and only once', async () => {
    const study = await Study.begin(gateway, sample.workspace, persona);
    await study.read(await study.unread());

    await study.steps.writeFacetReports();
    const again = await study.steps.writeFacetReports();

    const [asked, ...others] = askedFor(gateway, 'study.facet');
    expect(others).toEqual([]);
    expect(asked).toContain('<observations facet="manner" part="1 of 1">');
    expect(asked).toContain(`«${HIS_WORDS}»`);
    expect(asked).toContain('Lexicon: ნიმუში (მაგალითი)');
    expect(asked).not.toContain(NOT_HIS_WORDS);
    expect(again).toEqual({ written: 0, unverified: [], failures: [] });
  });

  it('writes the character study from the reports, not from the observations', async () => {
    const study = await Study.begin(gateway, sample.workspace, persona);
    await study.read(await study.unread());
    await study.steps.writeFacetReports();

    await study.steps.writeProfile();

    const [asked] = askedFor(gateway, 'study.profile');
    expect(asked).toContain('<report facet="manner" part="1 of 1">');
    expect(asked).toContain(REPORT);
    expect(asked).toContain(reading.summary);
    expect(asked).not.toContain('პირდაპირ ლაპარაკობს.');
  });

  it('leaves a report that could not be written for a later run', async () => {
    const busy = new ScriptedGateway((request) =>
      request.purpose === 'study.facet' ? new ModelUnavailableError('busy') : studying(request),
    );
    const study = await Study.begin(busy, sample.workspace, persona);
    await study.read(await study.unread());

    const reports = await study.steps.writeFacetReports();

    expect(reports).toEqual({
      written: 0,
      unverified: [],
      failures: [{ facet: 'manner', part: 1, reason: 'busy' }],
    });
    expect(await study.status()).toMatchObject({ facetReports: false });
    await expect(study.steps.writeProfile()).rejects.toThrow('has no report on manner');
  });

  it('chooses the passages one register at a time', async () => {
    const study = await Study.begin(gateway, sample.workspace, persona);
    await study.read(await study.unread());
    await study.steps.writeFacetReports();
    await study.steps.writeProfile();

    await study.steps.selectExemplars();

    const [asked, ...others] = askedFor(gateway, 'study.exemplars');
    expect(others).toEqual([]);
    expect(asked).toContain('<candidates register="plain">');
    expect(asked).toContain(PROFILE);
  });

  it('can be stopped and taken up again without reading anything twice', async () => {
    const begun = await Study.begin(gateway, sample.workspace, persona);
    const [first] = await begun.unread();
    await begun.read(first ? [first] : []);

    const resumed = await Study.resume(gateway, sample.workspace, persona, begun.buildId);
    const unread = await resumed.unread();

    expect(unread).toHaveLength(persona.corpus.documents.length - 1);
    expect(await resumed.status()).toMatchObject({ unread: 1, facetReports: false });
    await expect(resumed.steps.writeFacetReports()).rejects.toThrow('have not been read yet');
  });

  it('keeps the notes of an earlier build and reads only what has changed since', async () => {
    const first = await Study.begin(gateway, sample.workspace, persona, new Date('2026-01-01'));
    await first.read(await first.unread());
    const { corpusDir } = personaPaths(sample.workspace, SAMPLE_PERSONA_ID);
    const letter = persona.corpus.get(SAMPLE_LETTER_ID);
    await writeText(join(corpusDir, letter.file), 'წერილი შეიცვალა.');
    const changed = await readSampleHistorical(sample.workspace);

    const toRead = await partsToRead(sample.workspace, changed);
    const second = await Study.begin(gateway, sample.workspace, changed, new Date('2026-01-02'));
    const unread = await second.unread();

    expect(toRead.map((task) => task.document.id)).toEqual([SAMPLE_LETTER_ID]);
    expect(unread.map((task) => task.document.id)).toEqual([SAMPLE_LETTER_ID]);
    await expect(Study.resume(gateway, sample.workspace, changed, first.buildId)).rejects.toThrow(
      'The corpus has changed',
    );
  });

  it('does not begin the same build twice', async () => {
    const moment = new Date('2026-01-01');
    await Study.begin(gateway, sample.workspace, persona, moment);

    await expect(Study.begin(gateway, sample.workspace, persona, moment)).rejects.toThrow(
      'has already been begun',
    );
  });

  it('sizes the reading without a build and without asking the model anything', async () => {
    const tasks = planReading(persona.corpus.documents);
    const written = tasks.reduce((total, task) => total + task.text.length, 0);

    const size = await readingInputTokens(gateway, persona, tasks);

    expect(size).toBeGreaterThan(written);
    expect(gateway.requests).toHaveLength(0);
  });

  it('reads through a batch and collects the notes afterwards', async () => {
    const study = await Study.begin(gateway, sample.workspace, persona);

    await study.submitReading(await study.unread());
    expect(await study.batchProgress()).toMatchObject({ ended: true, succeeded: 2 });
    const result = await study.collectReading();

    expect(result).toMatchObject({ read: 2, failures: [] });
    expect(await study.status()).toMatchObject({ unread: 0, batchPending: false });
  });
});
