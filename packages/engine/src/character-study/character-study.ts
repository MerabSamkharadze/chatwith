import { BookStudy, type FinishedBookStudy } from '../book-study/book-study.js';
import { nameResolver, type Cast, type CastMember } from '../book-study/cast.js';
import { CHARACTER_FACETS, type CharacterFacet } from '../book-study/character-facet.js';
import type { ChapterNotes } from '../book-study/chapter-notes.js';
import { readStructured, type ModelGateway } from '../model/model-gateway.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { ChapterSummary, Exemplar } from '../persona/persona-build.js';
import type { CharacterPersona } from '../persona/persona-library.js';
import { buildPaths, personaPaths } from '../persona/persona-paths.js';
import { element } from '../prompt/markup.js';
import { BuildFiles } from '../study/build-files.js';
import { BuildSteps, type StepsStatus, type StudySubject } from '../study/build-steps.js';
import { facetParts, type FacetTask } from '../study/facet-parts.js';
import { observationLine } from '../study/facet-report.js';
import { timestampId } from '../timestamp-id.js';
import type { Chapter, Work } from '../work/work.js';
import type { Workspace } from '../workspace.js';
import {
  characterCardOutputSchema,
  characterCardRequest,
  characterExemplarRequest,
  characterFacetRequest,
  characterProfileRequest,
  LINES_FACET,
  toCharacterCard,
} from './character-prompts.js';

/**
 * The making of one build of a character of a book. The book was read once
 * for all its characters (`BookStudy`), so a build has no reading of its own:
 * from the notes on this character come the reports on the facets of the
 * character, the character study, the passages that show the manner and the
 * card (`steps`). The build also keeps what each chapter tells, which the
 * standing prompt holds as a map of the book.
 */
export class CharacterStudy {
  readonly steps: BuildSteps<CharacterFacet>;

  private constructor(
    gateway: ModelGateway,
    persona: CharacterPersona,
    book: FinishedBookStudy,
    files: BuildFiles,
    readonly buildId: string,
  ) {
    const subject = characterSubject(persona, book, memberOf(book.cast, persona));
    this.steps = new BuildSteps(gateway, subject, files, buildId);
  }

  /** Begins a new build, named after the moment it begins; the study of the book must be finished. */
  static async begin(
    gateway: ModelGateway,
    workspace: Workspace,
    persona: CharacterPersona,
    startedAt: Date = new Date(),
  ): Promise<CharacterStudy> {
    const book = await new BookStudy(gateway, workspace, persona.work).finished();
    memberOf(book.cast, persona);
    const buildId = timestampId(startedAt);
    const files = filesOf(workspace, persona, buildId);
    if (await files.exists()) throw new Error(`Build ${buildId} has already been begun`);
    await files.writeManifest({
      id: buildId,
      createdAt: startedAt.toISOString(),
      corpusFingerprint: book.fingerprint,
      model: MODEL_SETTINGS.profile.model,
    });
    await files.writeMap(bookMap(persona.work, book.notes));
    return new CharacterStudy(gateway, persona, book, files, buildId);
  }

  /** Takes up a build that was begun earlier, unless the study of the book has changed since. */
  static async resume(
    gateway: ModelGateway,
    workspace: Workspace,
    persona: CharacterPersona,
    buildId: string,
  ): Promise<CharacterStudy> {
    const book = await new BookStudy(gateway, workspace, persona.work).finished();
    const files = filesOf(workspace, persona, buildId);
    const manifest = await files.readManifest();
    if (manifest.corpusFingerprint !== book.fingerprint) {
      throw new Error(
        `The study of ${persona.work.id} has changed since build ${buildId} began; begin a new build`,
      );
    }
    return new CharacterStudy(gateway, persona, book, files, buildId);
  }

  status(): Promise<StepsStatus> {
    return this.steps.status(true);
  }
}

/** What each chapter of a book tells: the summaries of its parts, in the order of the book. */
export function bookMap(work: Work, notes: readonly ChapterNotes[]): ChapterSummary[] {
  const byChapter = Map.groupBy(notes, (item) => item.chapterId);
  return work.chapters.map(({ id, title }) => ({
    chapterId: id,
    title,
    summary: (byChapter.get(id) ?? []).map((item) => item.summary).join(' '),
  }));
}

/**
 * Cuts the notes on one character into what the reports are written from: for
 * every facet the observations on the character, chapter by chapter in the
 * order of the book, in as many parts as their size asks for.
 */
export function planCharacterFacets(
  work: Work,
  notes: readonly ChapterNotes[],
  isThem: (name: string) => boolean,
): FacetTask<CharacterFacet>[] {
  const byChapter = Map.groupBy(notes, (item) => item.chapterId);
  return CHARACTER_FACETS.flatMap((facet) => {
    const digests = work.chapters
      .map((chapter) => digest(chapter, byChapter.get(chapter.id) ?? [], facet, isThem))
      .filter((text) => text !== null);
    return facetParts(facet, digests);
  });
}

/** What the notes on one chapter hold on a facet of the character; `null` when they hold nothing. */
function digest(
  chapter: Chapter,
  notes: readonly ChapterNotes[],
  facet: CharacterFacet,
  isThem: (name: string) => boolean,
): string | null {
  const lines = notes
    .flatMap((item) => item.observations)
    .filter((observation) => observation.facet === facet && isThem(observation.character))
    .map(observationLine);
  if (facet === LINES_FACET) {
    const own = notes
      .flatMap((item) => item.lines)
      .filter((line) => isThem(line.character))
      .map((line) => `«${line.text}»`);
    if (own.length > 0) lines.push(`Lines: ${own.join(' ')}`);
  }
  return lines.length > 0
    ? element('chapter', { id: chapter.id, title: chapter.title }, lines.join('\n'))
    : null;
}

/** Every passage of the character's own words that the notes kept, with an id to choose it by. */
export function candidateLines(
  notes: readonly ChapterNotes[],
  isThem: (name: string) => boolean,
): Exemplar[] {
  return notes
    .flatMap(({ chapterId, lines }) =>
      lines
        .filter((line) => isThem(line.character))
        .map(({ register, text }) => ({ documentId: chapterId, register, passage: text })),
    )
    .map((candidate, index) => ({ id: `p${index + 1}`, ...candidate }));
}

/** Whether a name in the notes refers to the member of the cast with this id. */
export function refersTo(cast: Cast, castId: string): (name: string) => boolean {
  const resolve = nameResolver(cast.characters);
  return (name) => resolve(name) === castId;
}

function characterSubject(
  { definition, work }: CharacterPersona,
  book: FinishedBookStudy,
  member: CastMember,
): StudySubject<CharacterFacet> {
  const isThem = refersTo(book.cast, member.id);
  return {
    passages: work,
    facetTasks: async () => planCharacterFacets(work, book.notes, isThem),
    facetRequest: (task) => characterFacetRequest(definition, work, task),
    profileRequest: async (reports) =>
      characterProfileRequest(definition, work, bookMap(work, book.notes), reports),
    exemplarCandidates: async () => candidateLines(book.notes, isThem),
    exemplarRequest: (profile, register, candidates) =>
      characterExemplarRequest(definition, work, profile, register, candidates),
    cardRequest: (profile) => characterCardRequest(definition, work, member, profile),
    readCard: (reply) => toCharacterCard(readStructured(reply, characterCardOutputSchema)),
  };
}

/** The member of the cast a character is; fails when the cast of the book has no such member. */
function memberOf(cast: Cast, { definition, work }: CharacterPersona): CastMember {
  const member = cast.characters.find((character) => character.id === definition.castId);
  if (!member) {
    throw new Error(
      `"${definition.castId}" is not in the cast of ${work.id}: pnpm engine work ${work.id} lists it`,
    );
  }
  return member;
}

function filesOf(workspace: Workspace, persona: CharacterPersona, buildId: string): BuildFiles {
  return new BuildFiles(buildPaths(personaPaths(workspace, persona.definition.id), buildId));
}
