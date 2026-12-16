import { join } from 'node:path';
import type { Workspace } from '../workspace.js';

/** Where the files of one work live. */
export interface WorkPaths {
  dir: string;
  /** What the work is and where its text comes from; written by hand. */
  definitionFile: string;
  /** The chapters in the order of reading; written when the text is added. */
  chaptersFile: string;
  /** One text file per chapter. */
  chaptersDir: string;
  /** The reading of the book, which all its characters share. */
  studyDir: string;
}

export function workPaths(workspace: Workspace, workId: string): WorkPaths {
  const dir = join(workspace.worksDir, workId);
  return {
    dir,
    definitionFile: join(dir, 'work.json'),
    chaptersFile: join(dir, 'chapters.json'),
    chaptersDir: join(dir, 'chapters'),
    studyDir: join(dir, 'study'),
  };
}

export function chapterFile(paths: WorkPaths, chapterId: string): string {
  return join(paths.chaptersDir, `${chapterId}.txt`);
}
