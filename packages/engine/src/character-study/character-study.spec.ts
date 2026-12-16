import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookStudy } from '../book-study/book-study.js';
import { writeJson } from '../files.js';
import { messageText, type ModelRequest } from '../model/model-request.js';
import { PersonaLibrary, type CharacterPersona } from '../persona/persona-library.js';
import { personaPaths } from '../persona/persona-paths.js';
import {
  bookStudying,
  createTemporarySampleWorkspace,
  ELENE_SAYS,
  NOT_IN_THE_BOOK,
  readReadySampleCharacter,
  readSampleCharacter,
  SAMPLE_CHARACTER_ID,
  SAMPLE_WORK_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import type { CharacterCardOutput } from './character-prompts.js';
import { CharacterStudy } from './character-study.js';

const BOTH = { ka: 'ქართულად', en: 'In English' };
const REPORT = `# ღირებულებები\n\nამბობს: „${ELENE_SAYS}“ [c03]`;
const PROFILE = `# ელენე\n\nამბობს: „${ELENE_SAYS}“ და თითქოს: „${NOT_IN_THE_BOOK}“ [c03]`;

const card: CharacterCardOutput = {
  essence: BOTH,
  voice: BOTH,
  sources: BOTH,
  waiting_lines: [BOTH],
  after_story: { greeting: BOTH, starters: [BOTH] },
};

/** A model that answers every request of the study of the book and of a build of its character. */
function studying(request: ModelRequest): string {
  switch (request.purpose) {
    case 'study.facet':
      return REPORT;
    case 'study.profile':
      return PROFILE;
    case 'study.exemplars':
      return JSON.stringify({ selected: ['p1', 'p99'] });
    case 'study.card':
      return JSON.stringify(card);
    default:
      return bookStudying(request);
  }
}

/** What the model was asked in the requests of one purpose. */
function askedFor(gateway: ScriptedGateway, purpose: string): string[] {
  return gateway.requests
    .filter((request) => request.purpose === purpose)
    .map((request) => request.messages.map(messageText).join('\n'));
}

describe('CharacterStudy', () => {
  let sample: TemporarySampleWorkspace;
  let persona: CharacterPersona;
  let gateway: ScriptedGateway;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace({ ready: false });
    persona = await readSampleCharacter(sample.workspace);
    gateway = new ScriptedGateway(studying);
  });

  afterEach(() => sample.remove());

  async function studyTheBook(): Promise<void> {
    const book = new BookStudy(gateway, sample.workspace, persona.work);
    await book.read(await book.unread());
    await book.writeCast();
  }

  it('waits for the study of the book', async () => {
    await expect(CharacterStudy.begin(gateway, sample.workspace, persona)).rejects.toThrow(
      `parts of ${SAMPLE_WORK_ID} have not been read yet`,
    );
  });

  it('makes a build from the notes on the character, without reading the book again', async () => {
    await studyTheBook();
    const reads = gateway.requests.length;

    const study = await CharacterStudy.begin(gateway, sample.workspace, persona);
    const reports = await study.steps.writeFacetReports();
    const unverified = await study.steps.writeProfile();
    const exemplars = await study.steps.selectExemplars();
    await study.steps.writeCard();

    expect(gateway.requests.slice(reads).map((request) => request.purpose)).not.toContain(
      'book.notes',
    );
    expect(reports).toEqual({ written: 2, unverified: [], failures: [] });
    const facetRequests = askedFor(gateway, 'study.facet');
    expect(facetRequests.join('\n')).toContain(ELENE_SAYS);
    expect(facetRequests.join('\n')).not.toContain(NOT_IN_THE_BOOK);
    expect(unverified).toEqual([NOT_IN_THE_BOOK.slice(0, -1)]);
    expect(exemplars).toEqual([
      { id: 'p1', documentId: 'c03', register: 'warm', passage: ELENE_SAYS },
    ]);
    expect(await study.status()).toMatchObject({
      facetReports: true,
      profile: true,
      exemplars: true,
      card: true,
    });

    await new PersonaLibrary(sample.workspace).activate(SAMPLE_CHARACTER_ID, study.buildId);
    const built = await readReadySampleCharacter(sample.workspace);
    expect(built.build.map.map((chapter) => chapter.summary)).toEqual([
      'c01: ნიკო და ელენე.',
      'c02: ნიკო და ელენე.',
      'c03: ნიკო და ელენე.',
    ]);
    expect(built.build.card.modes).toEqual([
      { mode: 'after_story', greeting: BOTH, starters: [BOTH] },
    ]);
  });

  it('refuses a character who is not in the cast of the book', async () => {
    await studyTheBook();
    const { definitionFile } = personaPaths(sample.workspace, SAMPLE_CHARACTER_ID);
    await writeJson(definitionFile, { ...persona.definition, castId: 'nobody' });
    const stranger = await readSampleCharacter(sample.workspace);

    await expect(CharacterStudy.begin(gateway, sample.workspace, stranger)).rejects.toThrow(
      '"nobody" is not in the cast',
    );
  });
});
