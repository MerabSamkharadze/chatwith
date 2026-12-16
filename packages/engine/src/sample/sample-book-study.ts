import type { CastOutput } from '../book-study/cast.js';
import type { ChapterReading } from '../book-study/chapter-notes.js';
import type { ModelRequest } from '../model/model-request.js';
import { messageTextAt } from './request-text.js';
import { ELENE_SAYS } from './sample-book.js';

/** Words that the notes give as Elene's but that the sample book does not hold. */
export const NOT_IN_THE_BOOK = 'ეს სიტყვები წიგნში არსად წერია.';

/** Notes on a part: in the third chapter, one true line and one invented, one true observation and one invented. */
function reading(chapterId: string): ChapterReading {
  const last = chapterId === 'c03';
  return {
    summary: `${chapterId}: ნიკო და ელენე.`,
    narrator: 'ნიკო',
    cast: [
      { name: 'ელენე', aliases: ['ექიმი ელენე'] },
      { name: 'ნიკო', aliases: [] },
    ],
    observations: last
      ? [
          {
            character: 'ელენე',
            facet: 'values',
            claim: 'მეზობლობას ოჯახად თვლის.',
            speaker: 'self',
            evidence: ELENE_SAYS,
            confidence: 'firm',
          },
          {
            character: 'ელენე',
            facet: 'temper',
            claim: 'მოგონილი.',
            speaker: 'self',
            evidence: NOT_IN_THE_BOOK,
            confidence: 'firm',
          },
        ]
      : [],
    lines: last
      ? [
          { character: 'ელენე', kind: 'speech', register: 'warm', text: ELENE_SAYS },
          { character: 'ელენე', kind: 'speech', register: 'plain', text: NOT_IN_THE_BOOK },
        ]
      : [],
  };
}

const cast: CastOutput = {
  characters: [
    { id: 'elene', name: 'ელენე', names: ['ელენე', 'ექიმი ელენე'], description: 'ექიმი.' },
    { id: 'niko', name: 'ნიკო', names: ['ნიკო'], description: 'მთხრობელი.' },
  ],
};

/** A model that answers every request of the study of the sample book. */
export function bookStudying(request: ModelRequest): string {
  switch (request.purpose) {
    case 'book.notes': {
      const chapterId = /<chapter id="(c\d+)"/.exec(messageTextAt(request, 0))?.[1] ?? '';
      return JSON.stringify(reading(chapterId));
    }
    case 'book.cast':
      return JSON.stringify(cast);
    default:
      throw new Error(`Unexpected request: ${request.purpose}`);
  }
}
