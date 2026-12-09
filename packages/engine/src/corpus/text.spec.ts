import { describe, expect, it } from 'vitest';
import {
  containsPassage,
  countWords,
  normalizeForMatching,
  splitIntoSegments,
  splitParagraphs,
} from './text.js';

const SOFT_HYPHEN = String.fromCharCode(0x00ad);
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);
const NO_BREAK_SPACE = String.fromCharCode(0x00a0);

describe('normalizeForMatching', () => {
  it('treats different quotation marks, dashes and spacing as the same text', () => {
    const printed = `„მამული,   ენა,\nსარწმუნოება“ — ასე${NO_BREAK_SPACE}ითქვა`;
    const typed = '"მამული, ენა, სარწმუნოება" - ასე ითქვა';
    expect(normalizeForMatching(printed)).toBe(normalizeForMatching(typed));
  });

  it('drops soft hyphens and zero-width characters', () => {
    const hyphenated = `სა${SOFT_HYPHEN}ქარ${ZERO_WIDTH_SPACE}თველო`;
    expect(normalizeForMatching(hyphenated)).toBe('საქართველო');
  });
});

describe('containsPassage', () => {
  const text = normalizeForMatching(
    'ჩემო კარგო ქვეყანავ, რაზედ მოგიწყენია!\nაწმყო თუ არა გვწყალობს.',
  );

  it('finds a passage that spans a line break', () => {
    expect(containsPassage(text, 'მოგიწყენია! აწმყო თუ არა')).toBe(true);
  });

  it('rejects a passage with a changed word', () => {
    expect(containsPassage(text, 'ჩემო კარგო მამულო')).toBe(false);
  });

  it('rejects an empty passage', () => {
    expect(containsPassage(text, '   ')).toBe(false);
  });
});

describe('splitIntoSegments', () => {
  const paragraphs = ['a'.repeat(40), 'b'.repeat(40), 'c'.repeat(40)];
  const text = paragraphs.join('\n\n');

  it('keeps whole paragraphs and respects the limit', () => {
    const segments = splitIntoSegments(text, 90);
    expect(segments).toEqual([`${paragraphs[0]}\n\n${paragraphs[1]}`, paragraphs[2]]);
  });

  it('gives an oversized paragraph a segment of its own', () => {
    expect(splitIntoSegments(text, 10)).toEqual(paragraphs);
  });

  it('loses no text', () => {
    expect(splitIntoSegments(text, 50).join('\n\n')).toBe(text);
  });
});

describe('splitParagraphs and countWords', () => {
  it('ignores blank runs and counts words in any script', () => {
    expect(splitParagraphs('ერთი\n\n\n  ორი სამი  \n')).toEqual(['ერთი', 'ორი სამი']);
    expect(countWords('  ერთი ორი\nსამი ')).toBe(3);
    expect(countWords('   ')).toBe(0);
  });
});
