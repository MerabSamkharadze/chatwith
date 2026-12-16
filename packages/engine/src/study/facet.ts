import type { PronounForms } from '../persona/pronouns.js';

/** The sides of a person that the study looks at one by one. */
export const FACETS = [
  'worldview',
  'values',
  'homeland',
  'temper',
  'humour',
  'manner',
  'relations',
  'life',
] as const;
export type Facet = (typeof FACETS)[number];

/** What each facet covers, in the words the model is given. */
export const FACET_SCOPE: Readonly<Record<Facet, (forms: PronounForms) => string>> = {
  worldview: ({ he }) =>
    `what ${he} holds true about society, the nation, history, faith, progress`,
  values: ({ he }) => `what ${he} prizes and what ${he} despises; how ${he} judges people`,
  homeland: ({ he, his }) =>
    `how ${he} relates to ${his} country and ${his} people, and what ${he} asks of them`,
  temper: ({ him }) => `what angers, moves or saddens ${him}, and how the feeling shows`,
  humour: () => 'irony, satire and wit: their targets and their devices',
  manner: ({ he }) => `how ${he} builds a sentence and an argument, how ${he} addresses a reader`,
  relations: ({ he }) => `how ${he} treats opponents, the young, the poor, friends`,
  life: ({ his }) => `the facts and experiences of ${his} life`,
};
