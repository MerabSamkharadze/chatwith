import type { LocalizedText, PersonaIdentity } from '@marginalia/contract';

import { originOf } from './origin';

const inEnglish = (value: LocalizedText): string => value.en;

const identity = {
  id: 'someone',
  name: { ka: 'ვიღაც', en: 'Someone' },
  role: { ka: 'როლი', en: 'role' },
  monogram: { ka: 'ვ', en: 'S' },
  signature: { ka: 'ვ.', en: 'S.' },
};

describe('originOf', () => {
  it('gives the years a person from history lived', () => {
    const person: PersonaIdentity = {
      ...identity,
      kind: 'historical',
      born: 1837,
      died: 1907,
      places: { ka: 'ყვარელი', en: 'Kvareli' },
    };

    expect(originOf(person, inEnglish)).toBe('1837–1907');
  });

  it('gives the book of a character and its year, in the language of the page', () => {
    const character: PersonaIdentity = {
      ...identity,
      kind: 'character',
      work: {
        title: { ka: 'ეტიუდი ალისფერ ტონებში', en: 'A Study in Scarlet' },
        author: { ka: 'არტურ კონან დოილი', en: 'Arthur Conan Doyle' },
        year: 1887,
      },
    };

    expect(originOf(character, inEnglish)).toBe('A Study in Scarlet, 1887');
    expect(originOf(character, (value) => value.ka)).toBe('ეტიუდი ალისფერ ტონებში, 1887');
  });
});
