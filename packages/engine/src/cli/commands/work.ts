import { readFile } from 'node:fs/promises';
import { countWords } from '../../corpus/text.js';
import { readTextIfPresent } from '../../files.js';
import { writeWorkText } from '../../work/chapter-text.js';
import { loadWork, type Work } from '../../work/work.js';
import { workPaths } from '../../work/work-paths.js';
import type { Workspace } from '../../workspace.js';
import { count, table } from '../format.js';

/** Adds the text of a work from a prepared file, in place of any text it had. */
export async function addWorkText(
  workspace: Workspace,
  workId: string,
  file: string,
): Promise<void> {
  const paths = workPaths(workspace, workId);
  if ((await readTextIfPresent(paths.definitionFile)) === null) {
    throw new Error(
      `Describe the work in ${paths.definitionFile} first; works/README.md says how.`,
    );
  }
  await writeWorkText(paths, await readFile(file, 'utf8'));
  showWork(await loadWork(workspace, workId));
}

/** Shows what a work holds: its chapters in order, and their size. */
export function showWork(work: Work): void {
  const { title, author, year, language } = work.definition;
  console.log(`${title.en}, ${author.en} (${year}), in ${language}.\n`);
  const rows = work.chapters.map(({ id, title: chapterTitle, text }) => [
    id,
    chapterTitle,
    count(countWords(text)),
  ]);
  console.log(table([['chapter', 'title', 'words'], ...rows]));
  console.log(`\n${work.chapters.length} chapters, ${count(work.wordCount)} words.`);
}
