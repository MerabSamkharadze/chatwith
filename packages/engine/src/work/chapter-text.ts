import { rm } from 'node:fs/promises';
import { writeJson, writeText } from '../files.js';
import type { ChapterEntry } from './work.js';
import { chapterFile, type WorkPaths } from './work-paths.js';

/** A line that opens a chapter in a prepared text; the title follows the mark. */
const CHAPTER_HEADING = /^# +(\S.*?)\s*$/;

/** A chapter cut from a prepared text, before it has an id. */
export interface CutChapter {
  title: string;
  text: string;
}

/**
 * Cuts a prepared text into its chapters. Every chapter begins on a line of its
 * own that starts with `# ` and holds its title; the text has nothing before
 * the first such line.
 */
export function cutIntoChapters(text: string): CutChapter[] {
  const chapters: { title: string; lines: string[] }[] = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const heading = CHAPTER_HEADING.exec(line);
    const current = chapters.at(-1);
    if (heading?.[1] !== undefined) {
      chapters.push({ title: heading[1], lines: [] });
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim().length > 0) {
      throw new Error('The text must begin with a chapter heading: a line that starts with "# "');
    }
  }
  if (chapters.length === 0) throw new Error('The text has no chapter heading');
  return chapters.map(({ title, lines }) => {
    const body = lines.join('\n').trim();
    if (body.length === 0) throw new Error(`The chapter "${title}" has no text`);
    return { title, text: `${body}\n` };
  });
}

/**
 * Writes the chapters of a prepared text as the text of a work, in place of
 * any it had before. Chapters are named by their position: c01, c02 and so on.
 */
export async function writeWorkText(paths: WorkPaths, text: string): Promise<ChapterEntry[]> {
  const chapters = cutIntoChapters(text);
  const digits = Math.max(2, String(chapters.length).length);
  const named = chapters.map((chapter, index) => ({
    id: `c${String(index + 1).padStart(digits, '0')}`,
    ...chapter,
  }));
  await rm(paths.chaptersDir, { recursive: true, force: true });
  await Promise.all(named.map(({ id, text }) => writeText(chapterFile(paths, id), text)));
  const entries = named.map(({ id, title }) => ({ id, title }));
  await writeJson(paths.chaptersFile, entries);
  return entries;
}
