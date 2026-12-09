import { describe, expect, it } from 'vitest';
import { Corpus } from './corpus.js';
import type { CorpusDocument } from './document.js';
import { findUnverifiedQuotations } from './quotations.js';

const SOURCE = {
  name: 'test',
  url: 'https://example.org/test',
  license: 'CC0 1.0',
  retrievedOn: '2026-01-01',
};

function document(id: string, origin: CorpusDocument['origin'], text: string): CorpusDocument {
  return {
    id,
    title: id,
    genre: 'letter',
    origin,
    period: '1880',
    file: `${id}.txt`,
    source: SOURCE,
    text,
  };
}

const corpus = new Corpus('test', [
  document('own', 'own', 'ეს არის მისი საკუთარი გრძელი წინადადება,\nრომელიც ორ სტრიქონზეა.'),
  document('memoir', 'testimony', 'ეს სიტყვები სხვამ დაწერა მის შესახებ.'),
]);

describe('findUnverifiedQuotations', () => {
  it('accepts his own words, whatever the marks, the line breaks and the final punctuation', () => {
    const text =
      'მან თქვა: „მისი საკუთარი გრძელი წინადადება, რომელიც ორ სტრიქონზეა!“ და "ეს არის მისი საკუთარი".';

    expect(findUnverifiedQuotations(text, corpus)).toEqual([]);
  });

  it('reports words he did not write, also when someone else in the corpus wrote them', () => {
    const text = '«ეს მას არასოდეს დაუწერია სადმე» და „ეს სიტყვები სხვამ დაწერა“.';

    expect(findUnverifiedQuotations(text, corpus)).toEqual([
      'ეს მას არასოდეს დაუწერია სადმე',
      'ეს სიტყვები სხვამ დაწერა',
    ]);
  });

  it('leaves short quoted terms and titles alone', () => {
    expect(findUnverifiedQuotations('წაიკითხეთ „ოთარაანთ ქვრივი“ და „ივერია“.', corpus)).toEqual(
      [],
    );
  });
});
