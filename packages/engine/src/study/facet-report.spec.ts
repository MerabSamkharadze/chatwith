import { describe, expect, it } from 'vitest';
import { Corpus } from '../corpus/corpus.js';
import type { CorpusDocument } from '../corpus/document.js';
import { FACET_PART_CHARACTERS } from './facet-parts.js';
import { planFacets } from './facet-report.js';
import type { Observation, ReadingNotes } from './reading-notes.js';

const SOURCE = {
  name: 'test',
  url: 'https://example.org/test',
  license: 'CC0 1.0',
  retrievedOn: '2026-01-01',
};

function document(id: string, period: string): CorpusDocument {
  return {
    id,
    title: id,
    genre: 'journalism',
    origin: 'own',
    period,
    file: `${id}.txt`,
    source: SOURCE,
    text: 'ტექსტი.',
  };
}

function observation(facet: Observation['facet'], evidence: string): Observation {
  return { facet, claim: 'შენიშვნა.', speaker: 'author', evidence, confidence: 'firm' };
}

function notes(documentId: string, observations: Observation[], part = 1, parts = 1): ReadingNotes {
  return {
    documentId,
    part,
    parts,
    summary: 'შინაარსი.',
    observations,
    passages: [],
    lexicon: [],
    dropped: 0,
    fingerprint: `${documentId}.${part}`,
  };
}

/** Ids of the documents that a part of a facet shows, in the order it shows them. */
function documentsIn(observations: string): string[] {
  return [...observations.matchAll(/<document id="([^"]+)"/g)].map(([, id = '']) => id);
}

describe('planFacets', () => {
  it('gives every facet its own observations, from the earliest text to the latest', () => {
    const corpus = new Corpus('test', [
      document('late', '1899'),
      document('early', '1859–1872'),
      document('silent', '1880'),
    ]);

    const tasks = planFacets(corpus, [
      notes('late', [observation('humour', 'გვიანი ხუმრობა'), observation('life', 'ცხოვრება')]),
      notes('early', [observation('humour', 'მეორე ნაწილი')], 2, 2),
      notes('early', [observation('humour', 'პირველი ნაწილი')], 1, 2),
      notes('silent', []),
    ]);

    expect(tasks.map(({ facet, part, parts }) => ({ facet, part, parts }))).toEqual([
      { facet: 'humour', part: 1, parts: 1 },
      { facet: 'life', part: 1, parts: 1 },
    ]);
    const [humour, life] = tasks.map((task) => task.observations);
    expect(documentsIn(humour ?? '')).toEqual(['early', 'late']);
    expect(humour?.indexOf('პირველი ნაწილი')).toBeLessThan(humour?.indexOf('მეორე ნაწილი') ?? 0);
    expect(humour).toContain('- [author; firm] შენიშვნა. «გვიანი ხუმრობა»');
    expect(documentsIn(life ?? '')).toEqual(['late']);
  });

  it('reports on a facet with many observations in parts of about equal size', () => {
    const ids = Array.from({ length: 10 }, (_, index) => `text-${index}`);
    const corpus = new Corpus(
      'test',
      ids.map((id, index) => document(id, String(1860 + index))),
    );
    const long = 'ა'.repeat(FACET_PART_CHARACTERS / 4);

    const tasks = planFacets(
      corpus,
      ids.map((id) => notes(id, [observation('worldview', long)])),
    );

    expect(tasks.map(({ part, parts }) => `${part} of ${parts}`)).toEqual([
      '1 of 3',
      '2 of 3',
      '3 of 3',
    ]);
    const shown = tasks.map((task) => documentsIn(task.observations));
    expect(shown.flat()).toEqual(ids);
    expect(shown.map((part) => part.length)).toEqual([3, 4, 3]);
  });
});
