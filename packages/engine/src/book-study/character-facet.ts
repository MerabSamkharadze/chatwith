/** The sides of a character of a book that the study looks at one by one. */
export const CHARACTER_FACETS = [
  'worldview',
  'values',
  'temper',
  'humour',
  'manner',
  'relations',
  'life',
  'knowledge',
] as const;
export type CharacterFacet = (typeof CHARACTER_FACETS)[number];

/** What each facet covers, in the words the model is given. */
export const CHARACTER_FACET_SCOPE: Readonly<Record<CharacterFacet, string>> = {
  worldview: 'beliefs about the world, people, society, faith, right and wrong',
  values: 'what is prized and what is despised; the measure by which others are judged',
  temper: 'what angers, moves, frightens or delights, and how the feeling shows',
  humour: 'wit, irony and teasing: their targets and their devices',
  manner: 'the way of speaking: vocabulary, sentence, habits of address, turns of phrase',
  relations: 'how the character stands toward each of the others, and what passes between them',
  life: 'what happens to the character in the book, and what the book tells of their past',
  knowledge: 'what the character knows, has witnessed or has been told, and what is kept from them',
};
