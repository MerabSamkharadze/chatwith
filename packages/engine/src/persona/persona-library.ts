import {
  MODES_OF_KIND,
  type PersonaIdentity,
  type PersonaKind,
  type Persona,
  type SourceDepth,
} from '@marginalia/contract';
import { z } from 'zod';
import { loadCorpus, type Corpus } from '../corpus/corpus.js';
import {
  listFolders,
  readJson,
  readJsonIfPresent,
  readTextIfPresent,
  writeJson,
} from '../files.js';
import { SLUG } from '../slug.js';
import { loadWork, type Work } from '../work/work.js';
import type { Workspace } from '../workspace.js';
import {
  buildManifestSchema,
  builtCardSchema,
  chapterSummarySchema,
  coversModes,
  exemplarSchema,
  type CharacterBuild,
  type PersonaBuild,
} from './persona-build.js';
import {
  personaDefinitionSchema,
  type CharacterDefinition,
  type HistoricalDefinition,
} from './persona-definition.js';
import { buildPaths, personaPaths, type PersonaPaths } from './persona-paths.js';

/** Words of source material from which it counts as rich. */
const RICH_SOURCE_WORDS = 150_000;
/** Words of source material from which it counts as moderate. */
const MODERATE_SOURCE_WORDS = 30_000;

const activeBuildSchema = z.object({ buildId: z.string().min(1) });

/** A person from history, as everything known about them was at the moment it was read. */
export interface HistoricalPersona {
  kind: 'historical';
  definition: HistoricalDefinition;
  corpus: Corpus;
  /** What happened after the persona's death, for the observer; absent until written. */
  chronicle: string | null;
  /** The build people talk to; absent until a study has been run and activated. */
  build: PersonaBuild | null;
}

/** A character of a book, as everything known about them was at the moment it was read. */
export interface CharacterPersona {
  kind: 'character';
  definition: CharacterDefinition;
  work: Work;
  /** The build people talk to; absent until a study has been run and activated. */
  build: CharacterBuild | null;
}

export type PersonaSnapshot = HistoricalPersona | CharacterPersona;

export type ReadyHistoricalPersona = HistoricalPersona & { build: PersonaBuild };
export type ReadyCharacterPersona = CharacterPersona & { build: CharacterBuild };

/** A persona that has an active build and can be talked to. */
export type ReadyPersonaSnapshot = ReadyHistoricalPersona | ReadyCharacterPersona;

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
    return definition.kind === 'historical'
      ? readHistorical(paths, definition)
      : readCharacter(this.workspace, paths, definition);
  }

  async get(personaId: string): Promise<PersonaSnapshot> {
    const persona = await this.find(personaId);
    if (!persona) throw new Error(`Unknown persona: ${personaId}`);
    return persona;
  }

  /** Makes a finished build the one people talk to. */
  async activate(personaId: string, buildId: string): Promise<void> {
    const persona = await this.get(personaId);
    const paths = personaPaths(this.workspace, personaId);
    await (persona.kind === 'historical'
      ? readBuild(paths, buildId, persona.kind)
      : readCharacterBuild(paths, buildId));
    await writeJson(paths.activeBuildFile, { buildId });
  }
}

async function readHistorical(
  paths: PersonaPaths,
  definition: HistoricalDefinition,
): Promise<HistoricalPersona> {
  const [corpus, chronicle, active] = await Promise.all([
    loadCorpus(paths.corpusDir),
    readTextIfPresent(paths.chronicleFile),
    readActiveBuildId(paths),
  ]);
  assertBelongTogether(definition, corpus);
  const build = active === null ? null : await readBuild(paths, active, definition.kind);
  return { kind: 'historical', definition, corpus, chronicle, build };
}

async function readCharacter(
  workspace: Workspace,
  paths: PersonaPaths,
  definition: CharacterDefinition,
): Promise<CharacterPersona> {
  const [work, active] = await Promise.all([
    loadWork(workspace, definition.workId),
    readActiveBuildId(paths),
  ]);
  const build = active === null ? null : await readCharacterBuild(paths, active);
  return { kind: 'character', definition, work, build };
}

/** Fails when the definition of a persona and its corpus do not agree with each other. */
function assertBelongTogether(definition: HistoricalDefinition, corpus: Corpus): void {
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

async function readActiveBuildId(paths: PersonaPaths): Promise<string | null> {
  const active = await readJsonIfPresent(paths.activeBuildFile, activeBuildSchema);
  return active?.buildId ?? null;
}

/** Reads a finished build; fails when any of its parts is missing or its card does not fit its kind. */
async function readBuild(
  paths: PersonaPaths,
  buildId: string,
  kind: PersonaKind,
): Promise<PersonaBuild> {
  const files = buildPaths(paths, buildId);
  const [manifest, profile, exemplars, card] = await Promise.all([
    readJson(files.manifestFile, buildManifestSchema),
    readTextIfPresent(files.profileFile),
    readJson(files.exemplarsFile, z.array(exemplarSchema)),
    readJson(files.cardFile, builtCardSchema),
  ]);
  if (profile === null) throw new Error(`Build ${buildId} has no profile`);
  if (!coversModes(card, MODES_OF_KIND[kind])) {
    throw new Error(
      `The card of build ${buildId} does not describe the modes of a ${kind} persona`,
    );
  }
  return { manifest, profile, exemplars, card };
}

async function readCharacterBuild(paths: PersonaPaths, buildId: string): Promise<CharacterBuild> {
  const [build, map] = await Promise.all([
    readBuild(paths, buildId, 'character'),
    readJson(buildPaths(paths, buildId).mapFile, z.array(chapterSummarySchema)),
  ]);
  return { ...build, map };
}

/** The public description of a persona. */
export function describePersona(persona: PersonaSnapshot): Persona {
  const identity = identityOf(persona);
  if (!isReady(persona)) return { ...identity, status: 'preparing' };
  return {
    ...identity,
    status: 'ready',
    card: { ...persona.build.card, depth: sourceDepth(persona) },
  };
}

function identityOf(persona: PersonaSnapshot): PersonaIdentity {
  const { id, name, role, monogram, signature } = persona.definition;
  if (persona.kind === 'historical') {
    const { born, died, places } = persona.definition;
    return { kind: 'historical', id, name, role, monogram, signature, born, died, places };
  }
  const { title, author, year } = persona.work.definition;
  return { kind: 'character', id, name, role, monogram, signature, work: { title, author, year } };
}

/** How much material stands behind a voice: a person's own writing, or the book of a character. */
function sourceDepth(persona: PersonaSnapshot): SourceDepth {
  const words =
    persona.kind === 'historical' ? persona.corpus.ownWordCount : persona.work.wordCount;
  if (words >= RICH_SOURCE_WORDS) return 'rich';
  if (words >= MODERATE_SOURCE_WORDS) return 'moderate';
  return 'thin';
}
