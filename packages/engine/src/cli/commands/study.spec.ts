import { readdir } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PersonaLibrary } from '../../persona/persona-library.js';
import { personaPaths } from '../../persona/persona-paths.js';
import {
  createTemporarySampleWorkspace,
  SAMPLE_PERSONA_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../../sample/index.js';
import { runStudy } from './study.js';

describe('runStudy', () => {
  let sample: TemporarySampleWorkspace;

  beforeEach(async () => {
    sample = await createTemporarySampleWorkspace({ ready: false });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await sample.remove();
  });

  it('estimates a new study without beginning a build or asking the model anything', async () => {
    const said = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const gateway = new ScriptedGateway(() => {
      throw new Error('An estimate must not ask the model anything');
    });
    const persona = await new PersonaLibrary(sample.workspace).get(SAMPLE_PERSONA_ID);
    const { buildsDir } = personaPaths(sample.workspace, SAMPLE_PERSONA_ID);
    const buildsBefore = await readdir(buildsDir);

    await runStudy(gateway, sample.workspace, persona, { batch: false, estimate: true });

    expect(await readdir(buildsDir)).toEqual(buildsBefore);
    expect(said).toHaveBeenCalledWith(
      expect.stringContaining(`Parts to read: ${persona.corpus.documents.length}.`),
    );
  });
});
