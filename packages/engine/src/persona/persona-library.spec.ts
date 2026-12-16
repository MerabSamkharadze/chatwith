import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CORPUS_MANIFEST_FILE } from '../corpus/corpus.js';
import { corpusManifestSchema } from '../corpus/document.js';
import { readJson, writeJson } from '../files.js';
import {
  createTemporarySampleWorkspace,
  readReadySampleCharacter,
  readSamplePersona,
  SAMPLE_CHARACTER_ID,
  SAMPLE_PERSONA_ID,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { describePersona, isReady, PersonaLibrary } from './persona-library.js';
import { buildPaths, personaPaths } from './persona-paths.js';

describe('PersonaLibrary', () => {
  let sample: TemporarySampleWorkspace;
  let library: PersonaLibrary;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    library = new PersonaLibrary(sample.workspace);
  });

  afterAll(() => sample.remove());

  it('lists the personas of the workspace with their active builds', async () => {
    const personas = await library.list();

    expect(personas.map((persona) => persona.definition.id)).toEqual([
      SAMPLE_CHARACTER_ID,
      SAMPLE_PERSONA_ID,
    ]);
    expect(personas.every(isReady)).toBe(true);
  });

  it('describes a ready persona with its card and the depth of its sources', async () => {
    const described = describePersona(await library.get(SAMPLE_PERSONA_ID));

    expect(described).toMatchObject({
      kind: 'historical',
      id: SAMPLE_PERSONA_ID,
      born: 1820,
      status: 'ready',
      card: { depth: 'thin', waitingLines: expect.any(Array) },
    });
  });

  it('describes a character with the book it comes from and its one mode', async () => {
    const described = describePersona(await library.get(SAMPLE_CHARACTER_ID));

    expect(described).toMatchObject({
      kind: 'character',
      id: SAMPLE_CHARACTER_ID,
      work: { title: { en: 'A Sample Book' }, author: { en: 'Marginalia' }, year: 1900 },
      status: 'ready',
      card: { depth: 'thin', modes: [{ mode: 'after_story' }] },
    });
  });

  it('finds nothing for an unknown id or a path', async () => {
    expect(await library.find('nobody')).toBeUndefined();
    expect(await library.find('../sample')).toBeUndefined();
  });

  it('refuses to activate a build that does not exist', async () => {
    await expect(library.activate(SAMPLE_PERSONA_ID, 'missing')).rejects.toThrow();
  });
});

describe('PersonaLibrary over a build that does not fit its kind', () => {
  let sample: TemporarySampleWorkspace;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace();
  });

  afterEach(() => sample.remove());

  it('refuses a character build whose card holds the modes of a person from history', async () => {
    const historical = await readSamplePersona(sample.workspace);
    const character = await readReadySampleCharacter(sample.workspace);
    const buildId = character.build.manifest.id;
    const { cardFile } = buildPaths(personaPaths(sample.workspace, SAMPLE_CHARACTER_ID), buildId);
    await writeJson(cardFile, historical.build.card);

    await expect(
      new PersonaLibrary(sample.workspace).activate(SAMPLE_CHARACTER_ID, buildId),
    ).rejects.toThrow('does not describe the modes of a character persona');
  });
});

describe('PersonaLibrary over a definition and a corpus that do not agree', () => {
  let sample: TemporarySampleWorkspace;
  let library: PersonaLibrary;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace();
    library = new PersonaLibrary(sample.workspace);
  });

  afterEach(() => sample.remove());

  it('refuses a core text that is not among the own writings of the persona', async () => {
    const { definition } = await library.get(SAMPLE_PERSONA_ID);
    const { definitionFile } = personaPaths(sample.workspace, SAMPLE_PERSONA_ID);
    await writeJson(definitionFile, { ...definition, coreTexts: ['not-in-the-corpus'] });

    await expect(library.get(SAMPLE_PERSONA_ID)).rejects.toThrow('not-in-the-corpus');
  });

  it('refuses a corpus that is marked as the corpus of another persona', async () => {
    const { corpusDir } = personaPaths(sample.workspace, SAMPLE_PERSONA_ID);
    const manifestFile = join(corpusDir, CORPUS_MANIFEST_FILE);
    const manifest = await readJson(manifestFile, corpusManifestSchema);
    await writeJson(manifestFile, { ...manifest, personaId: 'someone-else' });

    await expect(library.get(SAMPLE_PERSONA_ID)).rejects.toThrow('someone-else');
  });
});
