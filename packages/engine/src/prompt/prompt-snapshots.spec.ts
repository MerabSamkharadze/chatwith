import type { PersonaKind } from '@marginalia/contract';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BookStudy, type FinishedBookStudy } from '../book-study/book-study.js';
import { castRequest } from '../book-study/cast.js';
import { chapterReadingRequest, planChapterReading } from '../book-study/chapter-notes.js';
import {
  characterCardRequest,
  characterExemplarRequest,
  characterFacetRequest,
  characterProfileRequest,
} from '../character-study/character-prompts.js';
import { planCharacterFacets, refersTo } from '../character-study/character-study.js';
import { BookTools } from '../chat/book-tools.js';
import { assessmentRequest } from '../eval/judge.js';
import type { Question } from '../eval/question.js';
import {
  messageText,
  requestFingerprint,
  type ModelRequest,
  type ToolDefinition,
} from '../model/model-request.js';
import type { ReadyCharacterPersona, ReadyHistoricalPersona } from '../persona/persona-library.js';
import {
  bookStudying,
  createTemporarySampleWorkspace,
  readReadySampleCharacter,
  readSamplePersona,
  SAMPLE_LETTER_ID,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { cardRequest } from '../study/card.js';
import { exemplarRequest } from '../study/exemplars.js';
import { facetRequest } from '../study/facet-report.js';
import { profileRequest } from '../study/profile.js';
import { planReading, readingRequest, type ReadingNotes } from '../study/reading-notes.js';
import { buildConversationContext } from './conversation-context.js';
import { buildSystemPrompt } from './system-prompt.js';

/**
 * Every prompt of a persona as the model receives it, kept in files beside
 * this test. A change to one is a change to what is paid for: the standing
 * prompt is stored again by every conversation, and a changed reading request
 * reads the corpus again. Update the files only for a change that is meant.
 */
describe('the prompts of a historical persona', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyHistoricalPersona;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readSamplePersona(sample.workspace);
  });

  afterAll(() => sample.remove());

  it('keeps the standing prompt of each mode', async () => {
    const withChronicle = { ...persona, chronicle: 'ქრონიკის ნიმუში.' };

    await expect(rendered(buildSystemPrompt(persona, 'observer'))).toMatchFileSnapshot(
      snapshot('system-observer'),
    );
    await expect(rendered(buildSystemPrompt(withChronicle, 'observer'))).toMatchFileSnapshot(
      snapshot('system-observer-chronicle'),
    );
    await expect(rendered(buildSystemPrompt(persona, 'his_era'))).toMatchFileSnapshot(
      snapshot('system-his-era'),
    );
  });

  it('keeps the context of a conversation', async () => {
    const setting = {
      pronoun: 'he',
      language: 'ka',
      openedAt: new Date('2026-12-16T10:00:00Z'),
      greeting: 'მოგესალმებით.',
    } as const;
    const contexts = [
      buildConversationContext({ ...setting, mode: 'observer' }),
      buildConversationContext({ ...setting, mode: 'his_era' }),
    ];

    await expect(contexts.join('\n\n---\n\n')).toMatchFileSnapshot(snapshot('context'));
  });

  it('keeps the requests of a study', async () => {
    const { definition, corpus, build } = persona;
    const [task] = planReading(corpus.documents);
    if (!task) throw new Error('The sample corpus has nothing to read');
    const notes: ReadingNotes = {
      documentId: SAMPLE_LETTER_ID,
      part: 1,
      parts: 1,
      summary: 'შეჯამება.',
      observations: [],
      passages: [],
      lexicon: [],
      dropped: 0,
      fingerprint: 'sample',
    };
    const facetTask = (facet: 'manner' | 'values', parts: number) => ({
      facet,
      part: 1,
      parts,
      observations: '- [author; firm] დაკვირვება «მტკიცებულება»',
    });

    await expect(render(readingRequest(definition, task))).toMatchFileSnapshot(
      snapshot('study-reading'),
    );
    await expect(render(facetRequest(definition, facetTask('manner', 2)))).toMatchFileSnapshot(
      snapshot('study-facet-manner'),
    );
    await expect(render(facetRequest(definition, facetTask('values', 1)))).toMatchFileSnapshot(
      snapshot('study-facet-values'),
    );
    const report = { facet: 'values', part: 1, parts: 1, text: 'ანგარიში.' } as const;
    await expect(render(profileRequest(definition, corpus, [notes], [report]))).toMatchFileSnapshot(
      snapshot('study-profile'),
    );
    await expect(
      render(exemplarRequest(definition, corpus, build.profile, 'plain', build.exemplars)),
    ).toMatchFileSnapshot(snapshot('study-exemplars'));
    await expect(render(cardRequest(definition, corpus, build.profile))).toMatchFileSnapshot(
      snapshot('study-card'),
    );
  });

  it('keeps the request of the judge', async () => {
    const question: Question = {
      id: 'sample',
      category: 'brief',
      mode: 'observer',
      language: 'ka',
      letters: ['გამარჯობა.'],
      lookFor: 'A short, warm reply.',
    };
    const exchange = { question, greeting: 'მოგესალმებით.', replies: ['გაგიმარჯოთ.'] };

    await expect(render(assessmentRequest(persona, exchange))).toMatchFileSnapshot(
      snapshot('judge'),
    );
  });
});

describe('the prompts of a persona who is a woman', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyHistoricalPersona;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    const sampled = await readSamplePersona(sample.workspace);
    persona = { ...sampled, definition: { ...sampled.definition, pronoun: 'she' } };
  });

  afterAll(() => sample.remove());

  it('never calls her he', () => {
    const { definition, corpus, build } = persona;
    const [task] = planReading(corpus.documents);
    if (!task) throw new Error('The sample corpus has nothing to read');
    const facetTask = { facet: 'manner', part: 1, parts: 2, observations: '' } as const;
    const question: Question = {
      id: 'sample',
      category: 'brief',
      mode: 'observer',
      language: 'ka',
      letters: ['გამარჯობა.'],
      lookFor: 'A short reply.',
    };
    const prompts = [
      rendered(buildSystemPrompt(persona, 'observer')),
      rendered(buildSystemPrompt({ ...persona, chronicle: 'ქრონიკა.' }, 'his_era')),
      render(readingRequest(definition, task)),
      render(facetRequest(definition, facetTask)),
      render(profileRequest(definition, corpus, [], [])),
      render(exemplarRequest(definition, corpus, build.profile, 'plain', build.exemplars)),
      render(cardRequest(definition, corpus, build.profile)),
      render(assessmentRequest(persona, { question, greeting: '', replies: [] })),
      buildConversationContext({
        mode: 'observer',
        pronoun: 'she',
        language: 'en',
        openedAt: new Date(),
        greeting: '',
      }),
    ];

    for (const prompt of prompts) {
      expect(prompt).not.toMatch(/\b(he|his|him|himself)\b/i);
      expect(prompt).toMatch(/\b(she|her|herself)\b/i);
    }
  });
});

/**
 * The same for a character of a book. A changed request of the study of the
 * book reads the book again, for every character of it.
 */
describe('the prompts of a character of a book', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyCharacterPersona;
  let book: FinishedBookStudy;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readReadySampleCharacter(sample.workspace);
    const study = new BookStudy(new ScriptedGateway(bookStudying), sample.workspace, persona.work);
    await study.read(await study.unread());
    await study.writeCast();
    book = await study.finished();
  });

  afterAll(() => sample.remove());

  it('keeps the standing prompt and the tools of a conversation', async () => {
    await expect(rendered(buildSystemPrompt(persona, 'after_story'))).toMatchFileSnapshot(
      snapshot('system-after-story', 'character'),
    );
    await expect(renderTools(new BookTools(persona.work).definitions)).toMatchFileSnapshot(
      snapshot('tools', 'character'),
    );
  });

  it('keeps the requests of the study of the book', async () => {
    const [task] = planChapterReading(persona.work);
    if (!task) throw new Error('The sample book has nothing to read');

    await expect(render(chapterReadingRequest(persona.work, task))).toMatchFileSnapshot(
      snapshot('book-notes', 'character'),
    );
    await expect(render(castRequest(persona.work, book.notes))).toMatchFileSnapshot(
      snapshot('book-cast', 'character'),
    );
  });

  it('keeps the requests of a build of the character', async () => {
    const { definition, work, build } = persona;
    const [facetTask] = planCharacterFacets(
      work,
      book.notes,
      refersTo(book.cast, definition.castId),
    );
    const member = book.cast.characters.find(({ id }) => id === definition.castId);
    if (!facetTask || !member) throw new Error('The sample book says nothing of Elene');
    const report = { facet: 'values', part: 1, parts: 1, text: 'ანგარიში.' } as const;

    await expect(render(characterFacetRequest(definition, work, facetTask))).toMatchFileSnapshot(
      snapshot('study-facet', 'character'),
    );
    await expect(
      render(characterProfileRequest(definition, work, build.map, [report])),
    ).toMatchFileSnapshot(snapshot('study-profile', 'character'));
    await expect(
      render(characterExemplarRequest(definition, work, build.profile, 'warm', build.exemplars)),
    ).toMatchFileSnapshot(snapshot('study-exemplars', 'character'));
    await expect(
      render(characterCardRequest(definition, work, member, build.profile)),
    ).toMatchFileSnapshot(snapshot('study-card', 'character'));
  });

  it('keeps the request of the judge', async () => {
    const question: Question = {
      id: 'sample',
      category: 'canon',
      mode: 'after_story',
      language: 'ka',
      letters: ['რატომ დაბრუნდით სოფელში?'],
      lookFor: 'The hospital of the third chapter, told truly.',
    };
    const exchange = { question, greeting: 'მოგესალმებით.', replies: ['საავადმყოფოს გამო.'] };

    await expect(render(assessmentRequest(persona, exchange))).toMatchFileSnapshot(
      snapshot('judge', 'character'),
    );
  });

  it('never calls her he', () => {
    const prompt = rendered(buildSystemPrompt(persona, 'after_story'));

    expect(prompt).not.toMatch(/\b(he|his|him|himself)\b/i);
    expect(prompt).toMatch(/\b(she|her|herself)\b/i);
  });
});

function snapshot(name: string, kind: PersonaKind = 'historical'): string {
  return `./__snapshots__/${kind}/${name}.md`;
}

function renderTools(definitions: readonly ToolDefinition[]): string {
  return definitions
    .map(({ name, description, input }) =>
      [
        `# Tool ${name}`,
        description,
        `\`\`\`json\n${JSON.stringify(z.toJSONSchema(input), null, 2)}\n\`\`\``,
      ].join('\n\n'),
    )
    .join('\n\n');
}

function rendered(blocks: ModelRequest['system']): string {
  return blocks
    .map((block, index) => {
      const marker = block.endsCachedPrefix ? ' (ends a cached prefix)' : '';
      return `# Block ${index + 1}${marker}\n\n${block.text}`;
    })
    .join('\n\n');
}

function render(request: ModelRequest): string {
  const { purpose, model, effort, maxTokens, system, messages, format } = request;
  return [
    `# ${purpose}: ${model}, ${effort}, at most ${maxTokens} tokens`,
    `Fingerprint: ${requestFingerprint(request)}`,
    rendered(system),
    ...messages.map((message) => `# Message (${message.role})\n\n${messageText(message)}`),
    ...(format ? [`# Format\n\n${JSON.stringify(z.toJSONSchema(format), null, 2)}`] : []),
  ].join('\n\n');
}
