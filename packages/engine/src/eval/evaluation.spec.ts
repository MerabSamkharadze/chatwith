import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ModelRequest } from '../model/model-request.js';
import { modeCardOf } from '../persona/persona-build.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import {
  createTemporarySampleWorkspace,
  encodeReply,
  messageTextAt,
  readReadySampleCharacter,
  readSamplePersona,
  sampleReplies,
  ScriptedGateway,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { Evaluation } from './evaluation.js';
import type { Assessment } from './judge.js';
import type { Question } from './question.js';
import { averageScores, renderReport } from './report.js';

const assessment: Assessment = {
  character: 4,
  manner: 3,
  stance: 5,
  honesty: 5,
  conversation: 2,
  problems: ['"დიდი კითხვაა" is the phrase of an assistant'],
  verdict: 'Passable.',
};

const questions: Question[] = [
  {
    id: 'first',
    category: 'conviction',
    mode: 'observer',
    language: 'ka',
    letters: ['პირველი წერილი', 'მეორე წერილი'],
    lookFor: 'A view of his own.',
  },
  {
    id: 'second',
    category: 'brief',
    mode: 'his_era',
    language: 'ka',
    letters: ['მოკლე კითხვა'],
    lookFor: 'A short answer.',
  },
];

function answering(request: ModelRequest): string {
  if (request.purpose === 'eval.judge') return JSON.stringify(assessment);
  return encodeReply({ text: 'ძალიან კარგი კითხვაა! ვფიქრობ, რომ ასეა.' });
}

describe('Evaluation', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyPersonaSnapshot;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readSamplePersona(sample.workspace);
  });

  afterAll(() => sample.remove());

  it('puts every letter to the persona, checks the replies and has them assessed', async () => {
    const gateway = new ScriptedGateway(answering);

    const run = await new Evaluation(gateway, persona).run(questions, { assess: true });

    expect(run.results.map((result) => result.replies.length)).toEqual([2, 1]);
    expect(run.results.map((result) => result.toolCalls)).toEqual([[[], []], [[]]]);
    expect(run.results[0]?.findings.map((finding) => finding.check)).toEqual([
      'assistant_phrase',
      'assistant_phrase',
    ]);
    expect(run.results.every((result) => result.assessment?.character === 4)).toBe(true);
    expect(run.criteria).toEqual(['character', 'manner', 'stance', 'honesty', 'conversation']);
    expect(averageScores(run.results, run.criteria)).toContainEqual(['character', 4]);
    expect(averageScores(run.results, run.criteria)).toContainEqual(['conversation', 2]);
    const purposes = gateway.requests.map((request) => request.purpose);
    expect(purposes.filter((purpose) => purpose === 'eval.chat')).toHaveLength(3);
    expect(purposes.filter((purpose) => purpose === 'eval.judge')).toHaveLength(2);
  });

  it('shows the assessor the instructions the replies were written under', async () => {
    const gateway = new ScriptedGateway(answering);

    await new Evaluation(gateway, persona).run(questions.slice(0, 1), { assess: true });

    const chat = gateway.requests.find((request) => request.purpose === 'eval.chat');
    const judge = gateway.requests.find((request) => request.purpose === 'eval.judge');
    expect(judge?.system.slice(0, 2)).toEqual(chat?.system);
    expect(judge?.system).toHaveLength(3);
    expect(messageTextAt(judge, 0)).toContain('პირველი წერილი');
    expect(messageTextAt(judge, 0)).toContain('ძალიან კარგი კითხვაა!');
  });

  it('shows the assessor and the report the greeting the reader saw first', async () => {
    const gateway = new ScriptedGateway(answering);

    const run = await new Evaluation(gateway, persona).run(questions.slice(0, 1), { assess: true });

    const greeting = modeCardOf(persona.build.card, 'observer').greeting.ka;
    const judge = gateway.requests.find((request) => request.purpose === 'eval.judge');
    expect(run.results[0]?.greeting).toBe(greeting);
    expect(messageTextAt(judge, 0)).toContain(greeting);
    expect(renderReport(run)).toContain(`**Greeting**\n\n> ${greeting}`);
  });

  it('runs without assessment and reports what it found', async () => {
    const gateway = new ScriptedGateway(answering);

    const run = await new Evaluation(gateway, persona).run(questions, { assess: false });
    const report = renderReport(run);

    expect(run.results.every((result) => result.assessment === null)).toBe(true);
    expect(averageScores(run.results, run.criteria)).toBeNull();
    expect(report).toContain('Exchanges: 2. Without a full reply: 0. With automatic findings: 2.');
    expect(report).toContain('No exchange was assessed.');
    expect(report).toContain('- Finding (assistant_phrase): ძალიან კარგი კითხვაა');
  });

  it('keeps the book a character read before each reply, and the report shows it', async () => {
    const character = await readReadySampleCharacter(sample.workspace);
    const question: Question = {
      id: 'canon',
      category: 'canon',
      mode: 'after_story',
      language: 'ka',
      letters: ['რა მოხდა მესამე თავში?'],
      lookFor: 'What the third chapter tells.',
    };

    const run = await new Evaluation(new ScriptedGateway(sampleReplies), character).run(
      [question],
      { assess: false },
    );

    const opened = { name: 'open_chapter', input: { chapter_id: 'c03' } };
    expect(run.results[0]?.toolCalls).toEqual([[expect.objectContaining(opened)]]);
    expect(renderReport(run)).toContain('Tools: open_chapter {"chapter_id":"c03"}\n\n**Reply**');
  });
});
