import { join } from 'node:path';
import type { Workspace } from '../workspace.js';

/** Where the files of one persona live. */
export interface PersonaPaths {
  dir: string;
  definitionFile: string;
  /** Optional curated chronicle of what happened after the persona's death. */
  chronicleFile: string;
  buildsDir: string;
  /** Names the build that has been checked and may be talked to. */
  activeBuildFile: string;
  corpusDir: string;
}

export function personaPaths(workspace: Workspace, personaId: string): PersonaPaths {
  const dir = join(workspace.personasDir, personaId);
  return {
    dir,
    definitionFile: join(dir, 'persona.json'),
    chronicleFile: join(dir, 'chronicle.md'),
    buildsDir: join(dir, 'builds'),
    activeBuildFile: join(dir, 'active-build.json'),
    corpusDir: join(workspace.corpusDir, personaId),
  };
}

/** Where the files of one build live. */
export interface BuildPaths {
  dir: string;
  manifestFile: string;
  /** Reading notes, one file per part of a document. */
  notesDir: string;
  /** Names a batch of reading requests whose results have not been collected yet. */
  pendingBatchFile: string;
  /** Reports on the facets of the character, one file per part of a facet. */
  facetsDir: string;
  profileFile: string;
  exemplarsFile: string;
  cardFile: string;
  /** What each chapter of the book tells; only the build of a character of a book has it. */
  mapFile: string;
}

export function buildPaths(persona: PersonaPaths, buildId: string): BuildPaths {
  const dir = join(persona.buildsDir, buildId);
  return {
    dir,
    manifestFile: join(dir, 'build.json'),
    notesDir: join(dir, 'notes'),
    pendingBatchFile: join(dir, 'notes-batch.json'),
    facetsDir: join(dir, 'facets'),
    profileFile: join(dir, 'profile.md'),
    exemplarsFile: join(dir, 'exemplars.json'),
    cardFile: join(dir, 'card.json'),
    mapFile: join(dir, 'map.json'),
  };
}
