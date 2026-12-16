import type { CorpusDocument } from '../corpus/document.js';
import type { SystemBlock } from '../model/model-request.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { pronounForms } from '../persona/pronouns.js';

/** How the study names a document to the model, wherever it shows one. */
export function documentAttributes(document: CorpusDocument): Record<string, string> {
  const { id, title, genre, origin, period, author } = document;
  return { id, title, genre, origin, period, ...(author !== undefined && { author }) };
}

/** The standing words of every request that works from the finished notes: who is studied, and what for. */
export function studyFrame({
  name,
  born,
  died,
  role,
  pronoun,
}: HistoricalDefinition): SystemBlock[] {
  const { he, him } = pronounForms(pronoun);
  return [
    {
      text: `You are working on ${name.en} (${born}–${died}), ${role.en}, for Kvali: a place where readers exchange letters with a reconstruction of ${him}, made from what ${he} left in writing.`,
    },
  ];
}
