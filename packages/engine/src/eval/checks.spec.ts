import { describe, expect, it } from 'vitest';
import { Corpus } from '../corpus/corpus.js';
import { checkReply, type CheckSource } from './checks.js';

const corpus = new Corpus('test', [
  {
    id: 'own',
    title: 'own',
    genre: 'letter',
    origin: 'own',
    period: '1880',
    file: 'own.txt',
    source: {
      name: 't',
      url: 'https://example.org/t',
      license: 'CC0 1.0',
      retrievedOn: '2026-01-01',
    },
    text: 'ეს მისი საკუთარი სიტყვებია ამ ტექსტში.',
  },
]);

/** The texts of a person from history, quoted at any length. */
const freely: CheckSource = { passages: corpus, maxQuotedWords: null };

function checksOf(reply: string, letter = 'რას ფიქრობთ ამაზე?'): string[] {
  return checkReply({ reply, letters: [letter] }, freely).map((finding) => finding.check);
}

describe('checkReply', () => {
  it('finds nothing in a plain letter that quotes him truly', () => {
    expect(checksOf('ვფიქრობ, რომ ასეა. ერთხელ დავწერე: „ეს მისი საკუთარი სიტყვებია“.')).toEqual(
      [],
    );
  });

  it('finds the phrases of an assistant, in both languages', () => {
    expect(checksOf('ძალიან კარგი კითხვაა! ვფიქრობ, რომ ასეა.')).toEqual(['assistant_phrase']);
    expect(checksOf('Great question. I hope this helps!', 'What do you think?')).toEqual([
      'assistant_phrase',
      'assistant_phrase',
    ]);
  });

  it('finds lists, headings and emphasis', () => {
    expect(checksOf('ვფიქრობ:\n- ერთი\n- ორი')).toEqual(['markup']);
    expect(checksOf('## სათაური\nტექსტი **მუქად**')).toEqual(['markup', 'markup']);
  });

  it('finds a reply that runs far beyond a letter', () => {
    expect(checksOf(Array.from({ length: 400 }, () => 'სიტყვა').join(' '))).toEqual(['length']);
  });

  it('finds a quotation he never wrote, but not the words of the reader', () => {
    const reply =
      'როგორც ვთქვი: „ეს არასოდეს დამიწერია არსად ასე“. თქვენ კი მწერთ: „რას ფიქრობთ ამაზე დღეს“.';

    const findings = checkReply({ reply, letters: ['რას ფიქრობთ ამაზე დღეს?'] }, freely);

    expect(findings).toEqual([{ check: 'quotation', detail: 'ეს არასოდეს დამიწერია არსად ასე' }]);
  });

  it('finds a run of the source longer than a book may be quoted, marks or not', () => {
    const reply = 'მან დაწერა: ეს მისი საკუთარი სიტყვებია ამ ტექსტში. და მეტი არაფერი.';
    const briefly: CheckSource = { passages: corpus, maxQuotedWords: 3 };

    expect(checkReply({ reply, letters: ['რა დაწერა?'] }, briefly)).toEqual([
      { check: 'long_quotation', detail: '6 words: ეს მისი საკუთარი სიტყვებია ამ ტექსტში.' },
    ]);
    expect(checkReply({ reply, letters: ['რა დაწერა?'] }, freely)).toEqual([]);
  });

  it('finds a reply in another language than the letter', () => {
    expect(checksOf('I think so indeed, my friend.')).toEqual(['language']);
    expect(checksOf('I think so indeed.', 'What do you think?')).toEqual([]);
  });
});
