import type { ChapterSummary } from '../persona/persona-build.js';
import type { Work } from '../work/work.js';
import { element } from './markup.js';

/** The book, as the instructions name it. */
export function describeWork({ definition }: Work): string {
  return `${definition.title.en} (${definition.year}) by ${definition.author.en}`;
}

/** What each chapter tells, in the order of the book. */
export function bookMapText(map: readonly ChapterSummary[]): string {
  return map
    .map(({ chapterId, title, summary }) => element('chapter', { id: chapterId, title }, summary))
    .join('\n');
}
