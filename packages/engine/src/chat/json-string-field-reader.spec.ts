import { describe, expect, it } from 'vitest';
import { JsonStringFieldReader } from './json-string-field-reader.js';

const BACKSLASH = String.fromCharCode(92);

function read(document: string, pieceLength: number): string {
  const reader = new JsonStringFieldReader('reply');
  let text = '';
  for (let start = 0; start < document.length; start += pieceLength) {
    text += reader.push(document.slice(start, start + pieceLength));
  }
  return text;
}

describe('JsonStringFieldReader', () => {
  const reply = 'ჩემო კარგო, "ენა" ერის\nსულია — \\ ასე მწამს.';
  const document = JSON.stringify({ reply, source_document_id: null, follow_ups: ['რატომ?'] });

  it('reads the field from a whole document', () => {
    expect(read(document, document.length)).toBe(reply);
  });

  it('reads the same text whatever the size of the pieces', () => {
    for (const pieceLength of [1, 2, 3, 7]) {
      expect(read(document, pieceLength)).toBe(reply);
    }
  });

  it('gives text as soon as it arrives', () => {
    const reader = new JsonStringFieldReader('reply');
    expect(reader.push('{"reply":"გამარ')).toBe('გამარ');
    expect(reader.push('ჯობა')).toBe('ჯობა');
    expect(reader.push('","follow_ups":[]}')).toBe('');
  });

  it('decodes unicode escapes, also when a character is written as a pair', () => {
    const letter = `${BACKSLASH}u10d0`;
    const pair = `${BACKSLASH}ud83d${BACKSLASH}ude00`;
    const escaped = `{"reply":"${letter}${pair}!"}`;
    expect(read(escaped, 1)).toBe(`ა${String.fromCodePoint(0x1f600)}!`);
  });

  it('never gives half of a paired character', () => {
    const reader = new JsonStringFieldReader('reply');
    expect(reader.push(`{"reply":"${BACKSLASH}ud83d`)).toBe('');
    expect(reader.push(`${BACKSLASH}ude00`)).toBe(String.fromCodePoint(0x1f600));
  });

  it('reads only the field of the outermost object', () => {
    const nested = JSON.stringify({
      draft: { reply: 'not this' },
      notes: ['reply', '{"reply":"nor this"}'],
      reply: 'this one',
    });
    expect(read(nested, 1)).toBe('this one');
  });

  it('ignores the field when its value is not a string', () => {
    expect(read('{"reply":null,"other":"text"}', 1)).toBe('');
  });
});
