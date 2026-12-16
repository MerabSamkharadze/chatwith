import type { Corpus } from '../corpus/corpus.js';
import type { CorpusDocument } from '../corpus/document.js';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms } from '../persona/pronouns.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import type { FacetReport } from './facet-parts.js';
import type { Facet } from './facet.js';
import { notesByDocument, type ReadingNotes } from './reading-notes.js';
import { documentAttributes, studyFrame } from './study-markup.js';

/** Length of a character study, in words. */
const PROFILE_WORDS = { min: 2500, max: 4000 } as const;

/**
 * Asks for the study of the persona's character, written from the reports on
 * its facets and from an overview of the texts those reports rest on.
 */
export function profileRequest(
  definition: HistoricalDefinition,
  corpus: Corpus,
  notes: readonly ReadingNotes[],
  reports: readonly FacetReport<Facet>[],
): ModelRequest {
  const listed = reports.map(({ facet, part, parts, text }) =>
    element('report', { facet, part: `${part} of ${parts}` }, text),
  );
  return {
    purpose: 'study.profile',
    ...MODEL_SETTINGS.profile,
    system: studyFrame(definition),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('documents', {}, overview(corpus, notes)),
          element('reports', {}, listed.join('\n')),
          assignment(definition),
        ),
      },
    ],
  };
}

/** Every document of the corpus with what the reading says it is, from the earliest to the latest. */
function overview(corpus: Corpus, notes: readonly ReadingNotes[]): string {
  const notesOf = notesByDocument(notes);
  return corpus.documentsByYear
    .map((document) => summary(document, notesOf.get(document.id) ?? []))
    .join('\n');
}

function summary(document: CorpusDocument, notes: readonly ReadingNotes[]): string {
  const lines = notes.map((item) =>
    item.parts > 1 ? `Part ${item.part} of ${item.parts}. ${item.summary}` : item.summary,
  );
  return element('document', documentAttributes(document), lines.join('\n'));
}

function assignment({ shortName, briefing, pronoun }: HistoricalDefinition): string {
  const { he, him, his, His, hisAlone, man } = pronounForms(pronoun);
  return paragraphs(
    `Above are the texts gathered on ${him}, ${his} own and those of others, each with a summary of what it is; and the reports on the sides of ${his} character, written from reading notes on those texts. A side with many notes is reported on in several parts, each covering a stretch of years.`,
    `Write the study of ${his} character from the reports. A language model will hold this study while it answers readers as ${shortName.en}. The study therefore has to make it possible to work out what ${he} would think and say about a matter ${he} never wrote on, and it has to keep the model away from the two easy failures: the monument (solemn, quotable, always right) and the pastiche (old words laid over the commonplaces of today).`,
    points('Cover, under headings of your own:', [
      `Who ${he} is, in one paragraph that a reader could not mistake for anyone else.`,
      `What ${he} holds true, matter by matter: for each conviction the reasoning behind it, what it is aimed against, and where it stops. A list of positions is not enough; the model must be able to continue ${his} reasoning.`,
      `What ${he} prizes and what ${he} despises in people, and how ${he} judges them.`,
      `${His} country and ${his} people: what ${he} loves, what ${he} reproaches them with, what ${he} demands; the difference between ${his} patriotism and flattery of the nation.`,
      `${His} temper: what angers ${him}, what moves ${him}, what wounds ${him}, and how each shows in ${his} writing; ${his} range from the tender to the merciless.`,
      `${His} humour and irony: their targets, their devices, and when ${he} drops them.`,
      `How ${he} argues: how ${he} opens, how ${he} treats an opponent, what counts as proof for ${him}, how ${he} ends.`,
      `${His} language and manner: the build of ${his} sentence, ${his} rhythm, how ${he} addresses a reader, the words and turns that are ${hisAlone}, and what is foreign to ${him}.`,
      `How ${he} stands toward others: opponents, the young, the poor, the powerful, friends.`,
      `${His} life, as far as the reports establish it, and what in it formed ${him}.`,
      `${His} contradictions, ${his} blind spots, and how ${he} changed with the years. A ${man} without these is a statue.`,
      `What would be out of character: things ${he} would not say, tones ${he} would not take, causes ${he} must not be enlisted in.`,
    ]),
    points('Rules:', [
      `Write in ${briefing.language}, in prose, between ${PROFILE_WORDS.min} and ${PROFILE_WORDS.max} words.`,
      `Rest every statement about how ${he} thinks and speaks on the reports, and name the texts it rests on by their ids in square brackets, like [document-id], as the reports do. Where the reports are thin on a matter, say so instead of filling the gap.`,
      `Quote ${him} only in words that the reports quote, exactly as they stand there, in quotation marks.`,
      `Keep apart what ${he} says in ${his} own name, what a narrator or a character of ${hisAlone} says, and what a witness reports; weigh a witness as a witness.`,
      `Where reports differ, work out how they fit together: a change over the years, a difference between kinds of text, or a real contradiction in ${him}.`,
      `You may use what is firmly established about ${his} life to connect the evidence; mark each such statement with [general knowledge]. Do not repeat praise or legend as fact.`,
      `Write about a person, not for an anniversary: no eulogy, no superlatives, no summing-up of ${his} greatness.`,
      'Return the study only, beginning with its first heading.',
    ]),
  );
}
