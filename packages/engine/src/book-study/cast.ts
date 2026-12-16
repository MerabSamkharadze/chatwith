import { createHash } from 'node:crypto';
import { z } from 'zod';
import { ModelOutputIncompleteError } from '../model/model-error.js';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { SLUG } from '../slug.js';
import type { Work } from '../work/work.js';
import type { ChapterNotes } from './chapter-notes.js';

export const castOutputSchema = z.object({
  characters: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      names: z.array(z.string()),
      description: z.string(),
    }),
  ),
});
export type CastOutput = z.infer<typeof castOutputSchema>;

const castMemberSchema = z.object({
  id: z.string().regex(SLUG),
  /** The fullest name the book gives the character. */
  name: z.string().min(1),
  /** Every name under which the notes speak of the character. */
  names: z.array(z.string().min(1)),
  /** Who the character is in the book, in one sentence. */
  description: z.string(),
  /** Passages of their own words the notes hold. */
  lines: z.number().int().nonnegative(),
  /** Observations the notes hold on them. */
  observations: z.number().int().nonnegative(),
  /** Chapters in which they appear. */
  chapters: z.number().int().nonnegative(),
});
export type CastMember = z.infer<typeof castMemberSchema>;

/** The people of a book, as the study of the book found them. */
export const castSchema = z.object({
  /** Marks the notes the cast was made from. */
  madeFrom: z.string(),
  characters: z.array(castMemberSchema),
});
export type Cast = z.infer<typeof castSchema>;

/** Marks a set of notes: it changes whenever any part is read anew. */
export function notesFingerprint(notes: readonly ChapterNotes[]): string {
  const hash = createHash('sha256');
  for (const item of notes) hash.update(item.fingerprint);
  return hash.digest('hex');
}

/** Asks for the cast of a book, from the names under which the notes speak of its people. */
export function castRequest(work: Work, notes: readonly ChapterNotes[]): ModelRequest {
  const parts = notes.map((item) =>
    element(
      'part',
      {
        chapter: item.chapterId,
        part: `${item.part} of ${item.parts}`,
        narrator: item.narrator ?? 'none',
      },
      namesIn(item).join('\n'),
    ),
  );
  return {
    purpose: 'book.cast',
    ...MODEL_SETTINGS.cast,
    system: [
      {
        text: `You are working on ${work.definition.title.en} (${work.definition.year}) by ${work.definition.author.en}, for Kvali: a place where readers exchange letters with the characters of books.`,
      },
    ],
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('parts', {}, parts.join('\n')),
          'Above are, part by part in the order of the book, the names under which the reading notes speak of its people. One person often appears under several names: a full name, a surname, a title with the name, a nickname, and "I" in a part they tell.',
          points(
            'Make the cast of the book: one entry for every person who appears, however minor.',
            [
              'id: a short identifier of lowercase Latin letters, digits and hyphens, made from the name, such as "anna-karenina".',
              'name: the fullest name the book gives them, in the language of the book.',
              'names: every name from the parts above that refers to them, exactly as it is written there.',
              'description: one sentence on who they are in the book, in the language of the book.',
            ],
          ),
          points('Rules:', [
            'Every name above belongs to one person at most. Leave out a name that refers to no person, or to different people in different parts.',
            'Give "I" to a narrator only when every part told in the first person is told by the same person.',
          ]),
        ),
      },
    ],
    format: castOutputSchema,
  };
}

/** Every name under which one part of the notes speaks of a person. */
function namesIn(notes: ChapterNotes): string[] {
  const names = [
    ...(notes.narrator === null ? [] : [notes.narrator]),
    ...notes.cast.flatMap(({ name, aliases }) => [name, ...aliases]),
    ...notes.observations.map((observation) => observation.character),
    ...notes.lines.map((line) => line.character),
  ];
  return [...new Set(names.map((name) => name.trim()).filter((name) => name.length > 0))];
}

/**
 * The cast as it is kept with the book: every person with the size of what the
 * notes hold on them. Fails when an id is not fit to name a file, or is given twice.
 */
export function toCast(notes: readonly ChapterNotes[], output: CastOutput): Cast {
  const ids = output.characters.map((character) => character.id);
  const unfit = ids.filter((id, index) => !SLUG.test(id) || ids.indexOf(id) !== index);
  if (unfit.length > 0) {
    throw new ModelOutputIncompleteError(
      `The cast has ids that are unfit or repeated: ${unfit.join(', ')}`,
    );
  }
  const resolve = nameResolver(output.characters);
  const characters = output.characters.map((character) => {
    const isThem = (name: string | null) => name !== null && resolve(name) === character.id;
    const lines = notes.flatMap((item) => item.lines).filter((line) => isThem(line.character));
    const observations = notes
      .flatMap((item) => item.observations)
      .filter((observation) => isThem(observation.character));
    const chapters = new Set(
      notes.filter((item) => namesIn(item).some(isThem)).map((item) => item.chapterId),
    );
    return {
      ...character,
      lines: lines.length,
      observations: observations.length,
      chapters: chapters.size,
    };
  });
  return { madeFrom: notesFingerprint(notes), characters };
}

/**
 * Finds whom a name in the notes refers to: the id of a member of the cast, or
 * `undefined`. When the cast gives one name to two people, the first keeps it.
 */
export function nameResolver(
  characters: readonly Pick<CastMember, 'id' | 'name' | 'names'>[],
): (name: string) => string | undefined {
  const byName = new Map<string, string>();
  for (const { id, name, names } of characters) {
    for (const each of [name, ...names]) {
      const key = nameKey(each);
      if (!byName.has(key)) byName.set(key, id);
    }
  }
  return (name) => byName.get(nameKey(name));
}

function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase();
}
