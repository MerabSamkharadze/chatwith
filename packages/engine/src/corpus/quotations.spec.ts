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

describe('quotations made the usual ways', () => {
  const story = new Corpus('story', [
    {
      ...document('an-evening-at-home', 'own', ''),
      title: 'An Evening at Home',
      text: [
        '“I can keep my own counsel,” he said, “but I never betray a friend. You may ask the others.”',
        '',
        'We sat by the fire until late. The rain had stopped, and the street below was quiet again.',
        '',
        '“Oh! a riddle, is it?” I cried, rubbing my hands. “How very pleasant. Do sit down.”',
      ].join('\n'),
    },
    document('a-second-evening', 'own', 'Nothing at all happened on the second evening.'),
  ]);

  it('takes one speech whole where the source breaks it with who said it', () => {
    const text = 'He told us: "I can keep my own counsel, but I never betray a friend."';

    expect(findUnverifiedQuotations(text, story)).toEqual([]);
  });

  it('takes words left out where an ellipsis shows it, within one text', () => {
    const text =
      '“We sat by the fire … the street below was quiet again.” But not “We sat by the fire … on the second evening.”';

    expect(findUnverifiedQuotations(text, story)).toEqual([
      'We sat by the fire … on the second evening',
    ]);
  });

  it('takes quotation marks turned single inside a quotation, closed before the speech ends', () => {
    const text =
      "I wrote: “'Oh! a riddle, is it?' I cried, rubbing my hands. 'How very pleasant.'”";

    expect(findUnverifiedQuotations(text, story)).toEqual([]);
  });

  it('takes the title of a text of the source as a name, not a quotation', () => {
    expect(findUnverifiedQuotations('as I wrote in "An Evening at Home"', story)).toEqual([]);
  });

  it('still reports words that are not there, or narration left out with no ellipsis', () => {
    const text =
      '"I can keep my own counsel, and I always betray a friend" and "We sat by the fire, and the street below was quiet."';

    expect(findUnverifiedQuotations(text, story)).toEqual([
      'I can keep my own counsel, and I always betray a friend',
      'We sat by the fire, and the street below was quiet',
    ]);
  });
});
