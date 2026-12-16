import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  isReady,
  PersonaLibrary,
  type CharacterPersona,
  type HistoricalPersona,
  type ReadyCharacterPersona,
  type ReadyHistoricalPersona,
} from '../persona/persona-library.js';
import type { Workspace } from '../workspace.js';
import { SAMPLE_CHARACTER_ID } from './sample-character.js';
import {
  SAMPLE_PERSONA_ID,
  writeSampleWorkspace,
  type SampleWorkspaceOptions,
} from './sample-workspace.js';

/** A sample workspace in a temporary folder. */
export interface TemporarySampleWorkspace {
  workspace: Workspace;
  /** Deletes the folder. */
  remove(): Promise<void>;
}

export async function createTemporarySampleWorkspace(
  options?: SampleWorkspaceOptions,
): Promise<TemporarySampleWorkspace> {
  const root = await mkdtemp(join(tmpdir(), 'marginalia-sample-'));
  return {
    workspace: await writeSampleWorkspace(root, options),
    remove: () => rm(root, { recursive: true, force: true }),
  };
}

/** Reads the sample persona from history of a sample workspace, built or not. */
export async function readSampleHistorical(workspace: Workspace): Promise<HistoricalPersona> {
  const persona = await new PersonaLibrary(workspace).get(SAMPLE_PERSONA_ID);
  if (persona.kind !== 'historical') throw new Error(`${SAMPLE_PERSONA_ID} is not from history`);
  return persona;
}

/** Reads the sample persona from history of a sample workspace, which has an active build. */
export async function readSamplePersona(workspace: Workspace): Promise<ReadyHistoricalPersona> {
  const persona = await readSampleHistorical(workspace);
  if (!isReady(persona)) throw new Error(`${SAMPLE_PERSONA_ID} has no active build`);
  return persona;
}

/** Reads the sample character of a sample workspace, built or not. */
export async function readSampleCharacter(workspace: Workspace): Promise<CharacterPersona> {
  const persona = await new PersonaLibrary(workspace).get(SAMPLE_CHARACTER_ID);
  if (persona.kind !== 'character') throw new Error(`${SAMPLE_CHARACTER_ID} is not a character`);
  return persona;
}

/** Reads the sample character of a sample workspace, which has an active build. */
export async function readReadySampleCharacter(
  workspace: Workspace,
): Promise<ReadyCharacterPersona> {
  const persona = await readSampleCharacter(workspace);
  if (!isReady(persona)) throw new Error(`${SAMPLE_CHARACTER_ID} has no active build`);
  return persona;
}
