import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isReady, PersonaLibrary, type ReadyPersonaSnapshot } from '../persona/persona-library.js';
import type { Workspace } from '../workspace.js';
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

/** Reads the sample persona of a sample workspace. */
export async function readSamplePersona(workspace: Workspace): Promise<ReadyPersonaSnapshot> {
  const persona = await new PersonaLibrary(workspace).get(SAMPLE_PERSONA_ID);
  if (!isReady(persona)) throw new Error('The sample persona has no active build');
  return persona;
}
