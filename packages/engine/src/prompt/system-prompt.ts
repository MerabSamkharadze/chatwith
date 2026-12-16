import { speaksIn, type ConversationMode } from '@marginalia/contract';
import type { SystemBlock } from '../model/model-request.js';
import type { ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { characterPrompt } from './character-prompt.js';
import { historicalPrompt } from './historical-prompt.js';

/**
 * The standing instructions of a conversation: first everything that makes the
 * voice, then where the persona stands in this mode. Each block ends a prefix
 * that every later turn repeats word for word.
 */
export function buildSystemPrompt(
  persona: ReadyPersonaSnapshot,
  mode: ConversationMode,
): SystemBlock[] {
  if (persona.kind === 'historical' && speaksIn('historical', mode)) {
    return historicalPrompt(persona, mode);
  }
  if (persona.kind === 'character' && speaksIn('character', mode)) {
    return characterPrompt(persona);
  }
  throw new Error(`${persona.definition.id} does not speak in the ${mode} mode`);
}
