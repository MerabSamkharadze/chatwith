import { MODES_OF_KIND, type ConversationMode } from '@marginalia/contract';
import { bookToolsOf } from '../../chat/book-tools.js';
import type { ModelGateway } from '../../model/model-gateway.js';
import { MODEL_SETTINGS, READER_CONVERSATION } from '../../model/model-settings.js';
import { costInUsd } from '../../model/pricing.js';
import type { ReadyPersonaSnapshot } from '../../persona/persona-library.js';
import { buildSystemPrompt } from '../../prompt/system-prompt.js';
import { count, dollars, table } from '../format.js';

/**
 * Shows how large the standing prompt of a conversation is, the tools included,
 * and what storing and re-reading it costs.
 */
export async function showPromptSize(
  gateway: ModelGateway,
  persona: ReadyPersonaSnapshot,
): Promise<void> {
  const { model } = MODEL_SETTINGS.chat;
  const modes: readonly ConversationMode[] = MODES_OF_KIND[persona.kind];
  const tools = bookToolsOf(persona);
  const rows = [['mode', 'tokens', 'to store', 'to re-read']];
  for (const mode of modes) {
    const tokens = await gateway.countInputTokens({
      purpose: 'prompt-size',
      ...MODEL_SETTINGS.chat,
      system: buildSystemPrompt(persona, mode),
      messages: [{ role: 'user', text: '?' }],
      ...(tools && { tools: { definitions: tools.definitions, callable: true } }),
    });
    const nothing = { model, inputTokens: 0, cacheReadTokens: 0, outputTokens: 0 };
    const stored = { '5m': 0, '1h': 0, [READER_CONVERSATION.cacheLifetime]: tokens };
    const toStore = costInUsd({ ...nothing, cacheWriteTokens: stored }, false);
    const toReread = costInUsd(
      { ...nothing, cacheWriteTokens: { '5m': 0, '1h': 0 }, cacheReadTokens: tokens },
      false,
    );
    rows.push([mode, count(tokens), price(toStore), price(toReread)]);
  }
  console.log(table(rows));
  console.log(
    `\nThe first letter after a pause of more than ${READER_CONVERSATION.cacheLifetime} pays to store the prompt; every other letter pays to re-read it.`,
  );
}

function price(cost: number | null): string {
  return cost === null ? 'unknown' : dollars(cost);
}
