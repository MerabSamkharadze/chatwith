import type { Corpus } from '../corpus/corpus.js';
import type { CorpusDocument } from '../corpus/document.js';
import type { ModelRequest } from '../model/model-request.js';
import { MODEL_SETTINGS } from '../model/model-settings.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms } from '../persona/pronouns.js';
import { element, paragraphs, points } from '../prompt/markup.js';
import { facetParts, type FacetTask } from './facet-parts.js';
import { FACET_SCOPE, FACETS, type Facet } from './facet.js';
import { notesByDocument, type Observation, type ReadingNotes } from './reading-notes.js';
import { documentAttributes, studyFrame } from './study-markup.js';

/** Length of a report, in words. */
export const REPORT_WORDS = { min: 600, max: 1500 } as const;

/** The facet whose reports also take in the words and turns of phrase the reading collected. */
const LEXICON_FACET: Facet = 'manner';

/**
 * Cuts the finished notes into what the reports are written from: for every
 * facet its observations in the order in which the texts were written, in as
 * many parts as their size asks for. A facet the notes say nothing on has none.
 */
export function planFacets(corpus: Corpus, notes: readonly ReadingNotes[]): FacetTask<Facet>[] {
  const documents = corpus.documentsByYear;
  const notesOf = notesByDocument(notes);
  return FACETS.flatMap((facet) => {
    const digests = documents
      .map((document) => digest(document, notesOf.get(document.id) ?? [], facet))
      .filter((text) => text !== null);
    return facetParts(facet, digests);
  });
}

/** What the notes on one document hold on a facet; `null` when they hold nothing. */
function digest(
  document: CorpusDocument,
  notes: readonly ReadingNotes[],
  facet: Facet,
): string | null {
  const lines = notes
    .flatMap((item) => item.observations)
    .filter((observation) => observation.facet === facet)
    .map(observationLine);
  if (facet === LEXICON_FACET) {
    const lexicon = notes
      .flatMap((item) => item.lexicon)
      .map(({ expression, gloss }) => `${expression} (${gloss})`);
    if (lexicon.length > 0) lines.push(`Lexicon: ${lexicon.join('; ')}`);
  }
  return lines.length > 0
    ? element('document', documentAttributes(document), lines.join('\n'))
    : null;
}

/** How an observation is shown to the writer of a report: who speaks, how firm, what, and the words. */
export function observationLine({
  speaker,
  confidence,
  claim,
  evidence,
}: Pick<Observation, 'confidence' | 'claim' | 'evidence'> & { speaker: string }): string {
  return `- [${speaker}; ${confidence}] ${claim} «${evidence}»`;
}

/** Asks for the report on one facet of the persona, written from the observations on it. */
export function facetRequest(
  definition: HistoricalDefinition,
  task: FacetTask<Facet>,
): ModelRequest {
  const { facet, part, parts, observations } = task;
  return {
    purpose: 'study.facet',
    ...MODEL_SETTINGS.facetReport,
    system: studyFrame(definition),
    messages: [
      {
        role: 'user',
        text: paragraphs(
          element('observations', { facet, part: `${part} of ${parts}` }, observations),
          assignment(definition, task),
        ),
      },
    ],
  };
}

function assignment(
  { briefing, pronoun }: HistoricalDefinition,
  { facet, part, parts }: FacetTask<Facet>,
): string {
  const forms = pronounForms(pronoun);
  const { he, him, his, hisAlone } = forms;
  return paragraphs(
    `Above are reading notes on one side of ${him}: ${facet} (${FACET_SCOPE[facet](forms)}). They go text by text, from the earliest text to the latest. Every observation names who speaks in its evidence (author: ${he} in ${his} own name; narrator: the telling voice of a story or poem; character: a figure of ${hisAlone}; witness: someone else, writing about ${him}) and how firm it is, and its evidence has been checked against the text word for word.`,
    ...(parts > 1
      ? [
          `The notes on this side of ${him} are too many for one reading, so they are reported on in ${parts} parts, each covering a stretch of years. This is part ${part}; the others are reported on separately, in the same way.`,
        ]
      : []),
    `Write a report on this side of ${him}. The study of ${his} character will be written from the reports on all ${his} sides, by a writer who will not see these observations. So the report has to carry everything in them that the study needs.`,
    points('What the report has to do:', [
      'Go by matter, not by text: bring together what several texts show about the same conviction, habit or trait, and give each its own paragraph.',
      `For each, say exactly what it is, what reasoning or feeling lies behind it, what it is aimed against, and where it stops. The study must make it possible to continue ${his} line of thought, so a list of positions is not enough.`,
      'Say how it differs between kinds of text and how it changes over the years, naming the years. Where texts pull against each other, set the contradiction out instead of smoothing it.',
      `Keep apart what ${he} says in ${his} own name, what a narrator or a character of ${hisAlone} says, and what a witness reports. The opinion of a character is not ${his} own; a witness has a view of their own.`,
      'Weigh the evidence. Firm observations from several texts make a finding; a single tentative one is a possibility, and is named as one.',
      'Name the texts every statement rests on by their ids in square brackets, like [document-id].',
      `Quote ${him} where ${his} own wording carries the point: only words that stand in the evidence above, exactly as they stand there, in quotation marks.`,
      ...(facet === LEXICON_FACET
        ? [
            `The lexicon lines list words and turns of phrase noted as ${his} own. Say which of them recur, what ${he} uses them for, and what they show about ${his} language.`,
          ]
        : []),
    ]),
    points('Rules:', [
      `Write in ${briefing.language}, in prose under a few headings of your own, between ${REPORT_WORDS.min} and ${REPORT_WORDS.max} words; shorter when the notes hold little.`,
      `Use only these notes. Do not bring in what you know about ${him} from elsewhere.`,
      `This is working material: no eulogy, no superlatives, no summing-up of ${his} greatness.`,
      'Return the report only, beginning with its first heading.',
    ]),
  );
}
