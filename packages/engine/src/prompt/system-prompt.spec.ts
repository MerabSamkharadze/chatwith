import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ReadyHistoricalPersona } from '../persona/persona-library.js';
import {
  createTemporarySampleWorkspace,
  readSamplePersona,
  SAMPLE_LETTER_ID,
  type TemporarySampleWorkspace,
} from '../sample/index.js';
import { buildSystemPrompt } from './system-prompt.js';

describe('buildSystemPrompt', () => {
  let sample: TemporarySampleWorkspace;
  let persona: ReadyHistoricalPersona;

  beforeAll(async () => {
    sample = await createTemporarySampleWorkspace();
    persona = await readSamplePersona(sample.workspace);
  });

  afterAll(() => sample.remove());

  it('gives both modes the same voice and a stance of their own', () => {
    const [observerVoice, observerStance] = buildSystemPrompt(persona, 'observer');
    const [eraVoice, eraStance] = buildSystemPrompt(persona, 'his_era');

    expect(observerVoice).toEqual(eraVoice);
    expect(observerVoice?.endsCachedPrefix).toBe(true);
    expect(observerStance?.text).toContain('the observer');
    expect(eraStance?.text).toContain('the spring of 1890, in an invented town');
  });

  it('holds the study, the passages and the core texts, and only lists the rest', () => {
    const [voice] = buildSystemPrompt(persona, 'observer');
    const text = voice?.text ?? '';
    const coreText = persona.corpus.get(SAMPLE_LETTER_ID);
    const [listed] = persona.corpus.ownDocuments.filter(
      (document) => document.id !== SAMPLE_LETTER_ID,
    );

    expect(text).toContain(persona.build.profile.trim());
    expect(text).toContain(persona.build.exemplars[0]?.passage);
    expect(text).toContain(coreText.text.trim());
    expect(text).toContain(`<writing id="${listed?.id}"`);
    expect(text).not.toContain(listed?.text.trim());
  });

  it('leaves out the part about texts in full when no text is given in full', () => {
    const [voice] = buildSystemPrompt(withCoreTexts(persona, []), 'observer');

    expect(voice?.text).not.toContain('# His texts in full');
    expect(voice?.text).toContain('# His other writings');
  });

  it('leaves out the list of other writings when every text is given in full', () => {
    const everyText = persona.corpus.ownDocuments.map((document) => document.id);
    const [voice] = buildSystemPrompt(withCoreTexts(persona, everyText), 'observer');

    expect(voice?.text).toContain('# His texts in full');
    expect(voice?.text).not.toContain('# His other writings');
  });
});

function withCoreTexts(
  persona: ReadyHistoricalPersona,
  coreTexts: readonly string[],
): ReadyHistoricalPersona {
  return { ...persona, definition: { ...persona.definition, coreTexts: [...coreTexts] } };
}
