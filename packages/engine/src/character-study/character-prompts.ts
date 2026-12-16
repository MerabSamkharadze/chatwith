import { LANGUAGES } from '@marginalia/contract';
import { z } from 'zod';
import type { CastMember } from '../book-study/cast.js';
import { CHARACTER_FACET_SCOPE, type CharacterFacet } from '../book-study/character-facet.js';
import { ModelOutputIncompleteError } from '../model/model-error.js';
import type { ModelRequest, SystemBlock } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import {
  builtCardSchema,
  type BuiltCard,
  type ChapterSummary,
  type Exemplar,
  type ExemplarRegister,
} from '../persona/persona-build.js';
import type { CharacterDefinition } from '../persona/persona-definition.js';
import { pronounForms, type PronounForms } from '../persona/pronouns.js';
import { bookMapText, describeWork } from '../prompt/book-markup.js';
import { LANGUAGE_NAMES } from '../prompt/languages.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { EXEMPLARS_PER_REGISTER, exemplarSelectionSchema } from '../study/exemplars.js';
import type { FacetReport, FacetTask } from '../study/facet-parts.js';
import { REPORT_WORDS } from '../study/facet-report.js';
import type { Work } from '../work/work.js';

/** Length of the study of a character, in words: a book holds less on one person than a life's writing. */
const PROFILE_WORDS = { min: 2000, max: 3500 } as const;

/** The facet whose reports also take in the character's own lines. */
export const LINES_FACET: CharacterFacet = 'manner';

/** The standing words of every request of a character's study: who is studied, and what for. */
export function characterStudyFrame(definition: CharacterDefinition, work: Work): SystemBlock[] {
  const { him } = pronounForms(definition.pronoun);
  return [
    {
      text: `You are working on ${definition.name.en}, ${definition.role.en}, a character of ${describeWork(work)}, for Kvali: a place where readers exchange letters with reconstructions of people from history and of characters from books. The reconstruction of ${him} is made from the book.`,
    },
  ];
}

/** Asks for the report on one facet of a character, written from the observations on it. */
export function characterFacetRequest(
  definition: CharacterDefinition,
  work: Work,
  task: FacetTask<CharacterFacet>,
): ModelRequest {
  const { facet, part, parts, observations } = task;
  const forms = pronounForms(definition.pronoun);
  const { he, him, his } = forms;
  return {
    purpose: 'study.facet',
    ...MODEL_SETTINGS.facetReport,
    system: characterStudyFrame(definition, work),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('observations', { facet, part: `${part} of ${parts}` }, observations),
          `Above are reading notes on one side of ${him}: ${facet} (${CHARACTER_FACET_SCOPE[facet]}). They go chapter by chapter, in the order of the book. Every observation names who speaks in its evidence (self: ${he}, in ${his} own words or in ${his} telling of the story; narrator: the telling voice of the book; other: another character, speaking of ${him}) and how firm it is, and its evidence has been checked against the book word for word.`,
          ...(parts > 1
            ? [
                `The notes on this side of ${him} are too many for one reading, so they are reported on in ${parts} parts, each covering a stretch of chapters. This is part ${part}; the others are reported on separately, in the same way.`,
              ]
            : []),
          `Write a report on this side of ${him}. The study of ${his} character will be written from the reports on all ${his} sides, by a writer who will not see these observations. So the report has to carry everything in them that the study needs.`,
          points('What the report has to do:', [
            'Go by matter, not by chapter: bring together what several chapters show about the same trait, belief, habit or bond, and give each its own paragraph.',
            `For each, say exactly what it is, what lies behind it, and where it stops. The study must make it possible to answer as ${him} about things the book does not show, so a list of traits is not enough.`,
            'Say how it changes in the course of the book, naming the chapters. Where chapters pull against each other, set the contradiction out instead of smoothing it.',
            `Keep apart what ${he} says, what the narrator says of ${him}, and what others say of ${him}. Another character's view of ${him} is that character's, and may be wrong.`,
            'Weigh the evidence. Firm observations from several chapters make a finding; a single tentative one is a possibility, and is named as one.',
            'Name the chapters every statement rests on by their ids in square brackets, like [c03].',
            `Quote ${him} where ${his} own wording carries the point: only words that stand in the evidence above, exactly as they stand there, in quotation marks.`,
            ...facetPoints(facet, forms),
          ]),
          points('Rules:', [
            `Write in ${work.definition.language}, in prose under a few headings of your own, between ${REPORT_WORDS.min} and ${REPORT_WORDS.max} words; shorter when the notes hold little.`,
            'Use only these notes. Do not bring in what you know about the book from elsewhere.',
            'This is working material: no praise, no superlatives.',
            'Return the report only, beginning with its first heading.',
          ]),
        ),
      },
    ],
  };
}

/** What the report on one facet has to do besides what every report does. */
function facetPoints(facet: CharacterFacet, { he, He, his, himself }: PronounForms): string[] {
  if (facet === LINES_FACET) {
    return [
      `The lines are passages of ${his} own words. Say what is characteristic in them: the words, the turns of phrase, the build of the sentence, how ${he} addresses others.`,
    ];
  }
  if (facet === 'knowledge') {
    return [
      `Say what ${he} knows by the end of the book and when ${he} learned it, and what ${he} never learns. ${He} will answer readers with that knowledge and no more.`,
      `Keep apart what ${he} saw for ${himself}, what ${he} was told and by whom, and what ${he} only supposes.`,
    ];
  }
  return [];
}

/**
 * Asks for the study of a character, written from the reports on the sides of
 * the character and from what each chapter of the book tells.
 */
export function characterProfileRequest(
  definition: CharacterDefinition,
  work: Work,
  map: readonly ChapterSummary[],
  reports: readonly FacetReport<CharacterFacet>[],
): ModelRequest {
  const { shortName, pronoun } = definition;
  const { he, He, him, his, His, hisAlone } = pronounForms(pronoun);
  const listed = reports.map(({ facet, part, parts, text }) =>
    element('report', { facet, part: `${part} of ${parts}` }, text),
  );
  return {
    purpose: 'study.profile',
    ...MODEL_SETTINGS.profile,
    system: characterStudyFrame(definition, work),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('chapters', {}, bookMapText(map)),
          element('reports', {}, listed.join('\n')),
          `Above are the chapters of ${describeWork(work)}, each with what happens in it, and the reports on the sides of ${his} character, written from reading notes on the book. A side with many notes is reported on in several parts, each covering a stretch of chapters.`,
          `Write the study of ${his} character from the reports. A language model will hold this study while it answers readers as ${shortName.en}, who speaks from ${his} own world after the story has ended. The study therefore has to make it possible to work out what ${he} would think and say about a matter the book never shows, and it has to keep the model away from the two easy failures: the summary (the plot retold in ${his} voice) and the costume (a few famous phrases laid over the commonplaces of today).`,
          points('Cover, under headings of your own:', [
            `Who ${he} is, in one paragraph that a reader could not mistake for anyone else.`,
            `What ${he} believes and values, and how ${he} judges people: the reasoning behind it, so that the model can continue it.`,
            `${His} temper: what angers, moves, frightens or delights ${him}, and how it shows.`,
            `${His} humour, if ${he} has any: its targets and its devices.`,
            `How ${he} speaks: the vocabulary, the build of ${his} sentence, how ${he} addresses others, the words and turns that are ${hisAlone}, and what is foreign to ${him}.`,
            `${His} bonds: each person who matters to ${him}, what passes between them, and how it changes.`,
            `${His} life: what the book tells of ${his} past, and what happens to ${him} in the book, in order.`,
            `What ${he} knows: what ${he} witnessed, what ${he} was told and by whom, and what ${he} never learns. ${He} will answer readers with this knowledge and no more.`,
            `How ${he} changes in the course of the book.`,
            `What would be out of character: things ${he} would not say, tones ${he} would not take.`,
          ]),
          points('Rules:', [
            `Write in ${work.definition.language}, in prose, between ${PROFILE_WORDS.min} and ${PROFILE_WORDS.max} words.`,
            'Rest every statement on the reports, and name the chapters it rests on by their ids in square brackets, like [c03], as the reports do. Where the reports are thin on a matter, say so instead of filling the gap.',
            `Quote ${him} and the book only in words that the reports quote, exactly as they stand there, in quotation marks.`,
            'Keep apart what the book shows as fact and what a character believes or claims.',
            `Where reports differ, work out how they fit together: a change in the course of the book, or a real contradiction in ${him}.`,
            'Write about a person, not a blurb: no praise, no superlatives.',
            'Return the study only, beginning with its first heading.',
          ]),
        ),
      },
    ],
  };
}

/** Asks which of the candidate lines of one register best show the character's manner. */
export function characterExemplarRequest(
  definition: CharacterDefinition,
  work: Work,
  profile: string,
  register: ExemplarRegister,
  candidates: readonly Exemplar[],
): ModelRequest {
  const { he, him, his } = pronounForms(definition.pronoun);
  const listed = candidates.map(({ id, documentId, passage }) =>
    element('passage', { id, chapter: documentId }, passage),
  );
  return {
    purpose: 'study.exemplars',
    ...MODEL_SETTINGS.exemplars,
    system: characterStudyFrame(definition, work),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('character_study', {}, profile),
          element('candidates', { register }, listed.join('\n')),
          `Above are the study of ${his} character, and passages of ${his} own words from the book that the reading notes put forward as showing how ${he} speaks. All of them are in one register: ${register}.`,
          `Choose the passages that will stand in front of a language model as the measure of ${his} manner in this register, whenever it answers readers as ${him}.`,
          points('How to choose:', [
            `At most ${EXEMPLARS_PER_REGISTER} passages; fewer when fewer deserve the place.`,
            'Prefer passages that sound like no one else in the book.',
            'Together they should come from as many moments of the book as the candidates allow.',
            'Avoid two passages that show the same thing.',
          ]),
          'Return the ids of the chosen passages, the best first.',
        ),
      },
    ],
    format: exemplarSelectionSchema,
  };
}

const localized = z.object({ ka: z.string(), en: z.string() });

export const characterCardOutputSchema = z.object({
  essence: localized,
  voice: localized,
  sources: localized,
  waiting_lines: z.array(localized),
  after_story: z.object({ greeting: localized, starters: z.array(localized) }),
});
export type CharacterCardOutput = z.infer<typeof characterCardOutputSchema>;

/** Asks for the card that introduces a character, and for the opening of a conversation. */
export function characterCardRequest(
  definition: CharacterDefinition,
  work: Work,
  member: CastMember,
  profile: string,
): ModelRequest {
  const languages = LANGUAGES.map((code) => `${LANGUAGE_NAMES[code]} (${code})`).join(' and ');
  const { he, him, his } = pronounForms(definition.pronoun);
  const outline = [
    `${describeWork(work)}: ${work.chapters.length} chapters, ${work.wordCount} words, in ${work.definition.language}.`,
    `${definition.name.en} appears in ${member.chapters} chapters; the reading kept ${member.lines} passages of ${his} own words and ${member.observations} observations on ${him}.`,
  ].join('\n');
  return {
    purpose: 'study.card',
    ...MODEL_SETTINGS.card,
    system: characterStudyFrame(definition, work),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('book_outline', {}, outline),
          element('character_study', {}, profile),
          `Above are an outline of the book and the study of ${his} character. Write the card that introduces ${him} to readers, and the opening of a conversation with ${him}. Every text is written in ${languages}; the versions say the same thing, each in the natural words of its own language.`,
          points('The card, in the third person:', [
            `essence: two or three sentences on who ${he} is in the book and why ${he} is worth writing to. No retelling of the plot, no superlatives.`,
            `voice: two or three sentences on how ${he} speaks and what a reader should expect of ${him}: ${his} tone, ${his} humour, what ${he} will not do.`,
            'sources: one or two sentences on what this reconstruction is made from, plain and exact, using the figures of the outline.',
            `waiting_lines: four short lines shown while ${he} writes a reply, in the present tense, each a small picture from ${his} world. At most six words each.`,
          ]),
          points(`The opening, in ${his} own words and manner:`, [
            `after_story.greeting: ${his} first words in a conversation where ${he} speaks from ${his} own world, after the story has ended, to a reader who comes to ${him} from outside it. Two or three sentences that invite a letter.`,
            `after_story.starters: four questions a reader of the book might open with, in the reader's voice, each under ten words and each in a different direction: ${his} part in the story, a person ${he} knows, ${his} view of something, something personal.`,
          ]),
          'Neither the greeting nor the starters gives away how the story ends, and neither turns a letter away: a reader may come with a question, a quarrel or a grief.',
          `Invent nothing about ${his} life, and quote nothing that the study does not quote.`,
        ),
      },
    ],
    format: characterCardOutputSchema,
  };
}

/** The card as it is kept in a build; fails when the model left a part of it empty. */
export function toCharacterCard(output: CharacterCardOutput): BuiltCard {
  const parsed = builtCardSchema.safeParse({
    essence: output.essence,
    voice: output.voice,
    sources: output.sources,
    waitingLines: output.waiting_lines,
    modes: [{ mode: 'after_story', ...output.after_story }],
  });
  if (!parsed.success) {
    throw new ModelOutputIncompleteError(
      `The card is incomplete: ${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
