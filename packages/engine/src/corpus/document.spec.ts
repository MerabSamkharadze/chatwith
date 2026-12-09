import { describe, expect, it } from 'vitest';
import { documentEntrySchema, firstYear, type DocumentEntry } from './document.js';

const entry: DocumentEntry = {
  id: 'a-letter',
  title: 'წერილი',
  genre: 'letter',
  origin: 'own',
  period: '1861',
  file: 'texts/a-letter.txt',
  source: {
    name: 'test',
    url: 'https://example.org/test',
    license: 'CC0 1.0',
    retrievedOn: '2026-01-01',
  },
};

describe('documentEntrySchema', () => {
  it.each(['1861', '1859–1872', '1859-1872'])('takes %s as a period', (period) => {
    expect(documentEntrySchema.safeParse({ ...entry, period }).success).toBe(true);
  });

  it.each(['the 1880s', '1861 წელი', ''])('refuses "%s" as a period', (period) => {
    expect(documentEntrySchema.safeParse({ ...entry, period }).success).toBe(false);
  });
});

describe('firstYear', () => {
  it('is the year of a document, or the first year of its span', () => {
    expect(firstYear(entry)).toBe(1861);
    expect(firstYear({ ...entry, period: '1859–1872' })).toBe(1859);
  });
});
