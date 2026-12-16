import type { ConversationMode, Language } from '@marginalia/contract';
import { pronounForms, type Pronoun } from '../persona/pronouns.js';
import { LANGUAGE_NAMES } from './languages.js';

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export interface ConversationSetting {
  mode: ConversationMode;
  /** How the instructions refer to the persona. */
  pronoun: Pronoun;
  /** Language of the reader's page. */
  language: Language;
  /** When the conversation began. */
  openedAt: Date;
  /** The persona's opening words, which the reader has already seen. */
  greeting: string;
}

/**
 * What the model has to know about one particular conversation. It is sent
 * inside the conversation, after the reader's first letter, so that the
 * standing instructions stay the same for every conversation.
 */
export function buildConversationContext(setting: ConversationSetting): string {
  const language = LANGUAGE_NAMES[setting.language];
  const { his } = pronounForms(setting.pronoun);
  const lines = [
    `The conversation opened with ${his} greeting, which the reader has already seen:`,
    setting.greeting,
    '',
    `The reader's page is in ${language}. Answer in the language the reader writes in; where that is unclear, in ${language}.`,
  ];
  if (setting.mode === 'observer') {
    lines.push(`Today is ${DATE_FORMAT.format(setting.openedAt)}.`);
  }
  return lines.join('\n');
}
