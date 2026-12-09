import type { Persona, SourceDepth } from '@marginalia/contract';
import { z } from 'zod';
import { loadCorpus, type Corpus } from '../corpus/corpus.js';
import {
  listFolders,
  readJson,
  readJsonIfPresent,
  readTextIfPresent,
  writeJson,
} from '../files.js';
import type { Workspace } from '../workspace.js';
import {
  buildManifestSchema,
  builtCardSchema,
  exemplarSchema,
  type PersonaBuild,
} from './persona-build.js';
import { SLUG } from '../slug.js';
import { personaDefinitionSchema, type PersonaDefinition } from './persona-definition.js';
import { buildPaths, personaPaths, type PersonaPaths } from './persona-paths.js';

/** Words of the persona's own writing from which the material counts as rich. */
const RICH_CORPUS_WORDS = 150_000;
/** Words of the persona's own writing from which the material counts as moderate. */
const MODERATE_CORPUS_WORDS = 30_000;

const activeBuildSchema = z.object({ buildId: z.string().min(1) });

/** Everything known about a persona at the moment it was read. */
export interface PersonaSnapshot {
  definition: PersonaDefinition;
  corpus: Corpus;
  /** What happened after the persona's death, for the observer; absent until written. */
  chronicle: string | null;
  /** The build people talk to; absent until a study has been run and activated. */
  build: PersonaBuild | null;
}

/** A persona that has an active build and can be talked to. */
export interface ReadyPersonaSnapshot extends PersonaSnapshot {
  build: PersonaBuild;
}

export function isReady(persona: PersonaSnapshot): persona is ReadyPersonaSnapshot {
  return persona.build !== null;
}

/** Reads personas from the workspace folders. */
export class PersonaLibrary {
  constructor(private readonly workspace: Workspace) {}

  async list(): Promise<PersonaSnapshot[]> {
    const folders = await listFolders(this.workspace.personasDir);
    const personas = await Promise.all(folders.map((id) => this.find(id)));
    return personas.filter((persona) => persona !== undefined);
  }

  async find(personaId: string): Promise<PersonaSnapshot | undefined> {
    if (!SLUG.test(personaId)) return undefined;
    const paths = personaPaths(this.workspace, personaId);
    const definition = await readJsonIfPresent(paths.definitionFile, personaDefinitionSchema);
    if (definition === null) return undefined;
    const [corpus, chronicle, build] = await Promise.all([
      loadCorpus(paths.corpusDir),
      readTextIfPresent(paths.chronicleFile),
      readActiveBuild(paths),
    ]);
    assertBelongTogether(definition, corpus);
    return { definition, corpus, chronicle, build };
  }

  async get(personaId: string): Promise<PersonaSnapshot> {
    const persona = await this.find(personaId);
    if (!persona) throw new Error(`Unknown persona: ${personaId}`);
    return persona;
  }

  /** Makes a finished build the one people talk to. */
  async activate(personaId: string, buildId: string): Promise<void> {
    const paths = personaPaths(this.workspace, personaId);
    await readBuild(paths, buildId);
    await writeJson(paths.activeBuildFile, { buildId });
  }
}

/** Fails when the definition of a persona and its corpus do not agree with each other. */
function assertBelongTogether(definition: PersonaDefinition, corpus: Corpus): void {
  if (corpus.personaId !== definition.id) {
    throw new Error(
      `The corpus of "${definition.id}" is marked as the corpus of "${corpus.personaId}"`,
    );
  }
  const own = new Set(corpus.ownDocuments.map((document) => document.id));
  const foreign = definition.coreTexts.filter((documentId) => !own.has(documentId));
  if (foreign.length > 0) {
    throw new Error(
      `Core texts of "${definition.id}" that are not among its own writings: ${foreign.join(', ')}`,
    );
  }
}

async function readActiveBuild(paths: PersonaPaths): Promise<PersonaBuild | null> {
  const active = await readJsonIfPresent(paths.activeBuildFile, activeBuildSchema);
  return active && readBuild(paths, active.buildId);
}

/** Reads a finished build; fails when any of its parts is missing. */
export async function readBuild(paths: PersonaPaths, buildId: string): Promise<PersonaBuild> {
  const files = buildPaths(paths, buildId);
  const [manifest, profile, exemplars, card] = await Promise.all([
    readJson(files.manifestFile, buildManifestSchema),
    readTextIfPresent(files.profileFile),
    readJson(files.exemplarsFile, z.array(exemplarSchema)),
    readJson(files.cardFile, builtCardSchema),
  ]);
  if (profile === null) throw new Error(`Build ${buildId} has no profile`);
  return { manifest, profile, exemplars, card };
}

/** The public description of a persona. */
export function describePersona(persona: PersonaSnapshot): Persona {
  const { id, name, born, died, places, role, monogram, signature } = persona.definition;
  const identity = { id, name, born, died, places, role, monogram, signature };
  if (!isReady(persona)) return { ...identity, status: 'preparing' };
  return {
    ...identity,
    status: 'ready',
    card: { ...persona.build.card, depth: sourceDepth(persona.corpus) },
  };
}

function sourceDepth(corpus: Corpus): SourceDepth {
  const words = corpus.ownWordCount;
  if (words >= RICH_CORPUS_WORDS) return 'rich';
  if (words >= MODERATE_CORPUS_WORDS) return 'moderate';
  return 'thin';
}
