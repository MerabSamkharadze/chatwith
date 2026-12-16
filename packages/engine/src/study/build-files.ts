import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import {
  listFiles,
  readJson,
  readJsonIfPresent,
  readTextIfPresent,
  writeJson,
  writeText,
} from '../files.js';
import {
  buildManifestSchema,
  builtCardSchema,
  chapterSummarySchema,
  exemplarSchema,
  type BuildManifest,
  type BuiltCard,
  type ChapterSummary,
  type Exemplar,
} from '../persona/persona-build.js';
import type { BuildPaths } from '../persona/persona-paths.js';
import type { FacetTask } from './facet-parts.js';
import { pendingBatchSchema, type PendingBatch, type PendingBatchFile } from './part-reading.js';
import { readingNotesSchema, type ReadingNotes, type ReadingTask } from './reading-notes.js';

const NOTES_EXTENSION = '.json';

/** The files of a build that is being made. */
export class BuildFiles implements PendingBatchFile {
  constructor(private readonly paths: BuildPaths) {}

  readManifest(): Promise<BuildManifest> {
    return readJson(this.paths.manifestFile, buildManifestSchema);
  }

  /** Whether the build has been begun. */
  async exists(): Promise<boolean> {
    return (await readTextIfPresent(this.paths.manifestFile)) !== null;
  }

  writeManifest(manifest: BuildManifest): Promise<void> {
    return writeJson(this.paths.manifestFile, manifest);
  }

  async readNotes(): Promise<ReadingNotes[]> {
    const names = await this.#noteFileNames();
    return Promise.all(
      names.map((name) => readJson(join(this.paths.notesDir, name), readingNotesSchema)),
    );
  }

  writeNotes(notes: ReadingNotes): Promise<void> {
    return writeJson(this.#notesFile(notes.documentId, notes.part), notes);
  }

  /** Whether the notes on a part have been written. */
  async hasNotes(task: ReadingTask): Promise<boolean> {
    return (await this.#noteFileNames()).includes(noteFileName(task.document.id, task.part));
  }

  readPendingBatch(): Promise<PendingBatch | null> {
    return readJsonIfPresent(this.paths.pendingBatchFile, pendingBatchSchema);
  }

  writePendingBatch(batch: PendingBatch): Promise<void> {
    return writeJson(this.paths.pendingBatchFile, batch);
  }

  clearPendingBatch(): Promise<void> {
    return rm(this.paths.pendingBatchFile, { force: true });
  }

  readFacetReport(task: FacetTask): Promise<string | null> {
    return readTextIfPresent(this.#facetFile(task));
  }

  writeFacetReport(task: FacetTask, report: string): Promise<void> {
    return writeText(this.#facetFile(task), asFileText(report));
  }

  readProfile(): Promise<string | null> {
    return readTextIfPresent(this.paths.profileFile);
  }

  writeProfile(profile: string): Promise<void> {
    return writeText(this.paths.profileFile, asFileText(profile));
  }

  readExemplars(): Promise<Exemplar[] | null> {
    return readJsonIfPresent(this.paths.exemplarsFile, z.array(exemplarSchema));
  }

  writeExemplars(exemplars: readonly Exemplar[]): Promise<void> {
    return writeJson(this.paths.exemplarsFile, exemplars);
  }

  readCard(): Promise<BuiltCard | null> {
    return readJsonIfPresent(this.paths.cardFile, builtCardSchema);
  }

  writeCard(card: BuiltCard): Promise<void> {
    return writeJson(this.paths.cardFile, card);
  }

  readMap(): Promise<ChapterSummary[] | null> {
    return readJsonIfPresent(this.paths.mapFile, z.array(chapterSummarySchema));
  }

  writeMap(map: readonly ChapterSummary[]): Promise<void> {
    return writeJson(this.paths.mapFile, map);
  }

  #notesFile(documentId: string, part: number): string {
    return join(this.paths.notesDir, noteFileName(documentId, part));
  }

  #facetFile({ facet, part }: FacetTask): string {
    return join(this.paths.facetsDir, `${facet}.${part}.md`);
  }

  async #noteFileNames(): Promise<string[]> {
    const names = await listFiles(this.paths.notesDir);
    return names.filter((name) => name.endsWith(NOTES_EXTENSION));
  }
}

/** A text the model wrote, as it is kept in a file: trimmed, and ending with a line break. */
function asFileText(text: string): string {
  return `${text.trim()}\n`;
}

function noteFileName(documentId: string, part: number): string {
  return `${documentId}.${part}${NOTES_EXTENSION}`;
}
