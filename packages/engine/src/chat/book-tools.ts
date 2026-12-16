import { z } from 'zod';
import { normalizeForMatching, splitParagraphs } from '../corpus/text.js';
import type { ToolCall, ToolDefinition, ToolResult } from '../model/model-request.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { element, paragraphs } from '../prompt/markup.js';
import type { Chapter, Work } from '../work/work.js';

/** How many passages a search shows at most. */
export const MAX_FINDINGS = 8;

/** Words shown on each side of a phrase that a search found. */
const CONTEXT_WORDS = 60;

const WORD_BREAK = /\s+/;

/** A paragraph of the book, ready to be searched. */
interface SearchableParagraph {
  chapter: Chapter;
  words: string[];
  /** The words in the form used for matching, lower-cased, one space apart. */
  matching: string;
}

const FIND_INPUT = z.object({
  phrase: z.string().describe('A word or a few words, as they would stand in the book.'),
});

function openInput(work: Work) {
  return z.object({
    chapter_id: z
      .enum(work.chapters.map((chapter) => chapter.id))
      .describe('The id of the chapter, as the map of the book gives it.'),
  });
}

/**
 * The tools through which a character of a book reads the book while answering:
 * the standing prompt holds only a map of it.
 */
export class BookTools {
  readonly definitions: readonly ToolDefinition[];
  readonly #openInput: ReturnType<typeof openInput>;
  #paragraphs: SearchableParagraph[] | undefined;

  constructor(private readonly work: Work) {
    this.#openInput = openInput(work);
    this.definitions = [
      {
        name: 'open_chapter',
        description:
          'Gives the full text of one chapter of the book. Open a chapter when the reply rests on a particular of the book that the map does not settle: who said what, in what order, a name, a place, a time, the words of a passage. Do not open one for what the map and the study already answer.',
        input: this.#openInput,
      },
      {
        name: 'find_in_book',
        description: `Searches the whole book for a word or a phrase, ignoring case, and gives the passages where it stands with the id of each chapter, at most ${MAX_FINDINGS}. Use it to find where something is told when you do not know the chapter: a name, a thing, a turn of phrase. The exact words of the book find best, and a short phrase finds more than a long one.`,
        input: FIND_INPUT,
      },
    ];
  }

  /** Carries out one call; a call that cannot be carried out gives a failed result. */
  run(call: ToolCall): ToolResult {
    if (call.name === 'open_chapter') {
      const input = this.#openInput.safeParse(call.input);
      if (!input.success) return failed(call, z.prettifyError(input.error));
      const { id, title, text } = this.work.get(input.data.chapter_id);
      return { callId: call.id, content: element('chapter', { id, title }, text), failed: false };
    }
    if (call.name === 'find_in_book') {
      const input = FIND_INPUT.safeParse(call.input);
      if (!input.success) return failed(call, z.prettifyError(input.error));
      return this.#find(call, input.data.phrase);
    }
    return failed(call, `There is no tool named ${call.name}.`);
  }

  #find(call: ToolCall, phrase: string): ToolResult {
    const needle = matchingForm(phrase);
    if (needle.length === 0) return failed(call, 'The phrase is empty.');
    const found = this.#searchable().flatMap((paragraph) => {
      const at = paragraph.matching.indexOf(needle);
      return at < 0 ? [] : [excerpt(paragraph, wordsBefore(paragraph.matching, at), needle)];
    });
    if (found.length === 0) {
      return { callId: call.id, content: `No passage of the book has "${phrase}".`, failed: false };
    }
    const shown = found.slice(0, MAX_FINDINGS);
    const count =
      found.length > shown.length
        ? `"${phrase}" stands in ${found.length} passages; the first ${shown.length} follow.`
        : `"${phrase}" stands in ${found.length} ${found.length === 1 ? 'passage' : 'passages'}.`;
    return { callId: call.id, content: paragraphs(count, ...shown), failed: false };
  }

  #searchable(): SearchableParagraph[] {
    this.#paragraphs ??= this.work.chapters.flatMap((chapter) =>
      splitParagraphs(chapter.text).map((paragraph) => {
        const words = paragraph.split(WORD_BREAK).filter((word) => matchingForm(word) !== '');
        return { chapter, words, matching: words.map(matchingForm).join(' ') };
      }),
    );
    return this.#paragraphs;
  }
}

/** The tools of a persona's conversations: a character reads its book, a person from history nothing. */
export function bookToolsOf(persona: ReadyPersonaSnapshot): BookTools | null {
  return persona.kind === 'character' ? new BookTools(persona.work) : null;
}

function failed(call: ToolCall, reason: string): ToolResult {
  return { callId: call.id, content: reason, failed: true };
}

function matchingForm(text: string): string {
  return normalizeForMatching(text).toLowerCase();
}

/** How many words of a matching form stand before a position in it. */
function wordsBefore(matching: string, position: number): number {
  return matching.slice(0, position).split(' ').length - 1;
}

/** The phrase found, with some words on each side, marked with its chapter. */
function excerpt({ chapter, words }: SearchableParagraph, first: number, needle: string): string {
  const start = Math.max(0, first - CONTEXT_WORDS);
  const end = Math.min(words.length, first + needle.split(' ').length + CONTEXT_WORDS);
  const text = [
    start > 0 ? '…' : '',
    words.slice(start, end).join(' '),
    end < words.length ? '…' : '',
  ].join(' ');
  return element('passage', { chapter: chapter.id, title: chapter.title }, text.trim());
}
