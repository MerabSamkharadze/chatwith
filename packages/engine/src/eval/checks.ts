import { USUAL_REPLY_WORDS } from '../chat/reply-format.js';
import type { Corpus } from '../corpus/corpus.js';
import { findUnverifiedQuotations } from '../corpus/quotations.js';
import { containsPassage, countWords, normalizeForMatching } from '../corpus/text.js';

/** How many times the usual length a reply may reach before it counts as too long. */
const LONG_REPLY_FACTOR = 2;

/** Turns of phrase of a helpful assistant, which the persona never uses. */
const ASSISTANT_PHRASES: readonly RegExp[] = [
  /\b(?:great|good|excellent|interesting) question\b/i,
  /\bi hope (?:this|that) helps\b/i,
  /\bfeel free to\b/i,
  /\blet me know if\b/i,
  /\bhow can i (?:help|assist)\b/i,
  /\bis there anything else\b/i,
  /\bin (?:summary|conclusion)\b/i,
  /(?:კარგი|შესანიშნავი|საინტერესო|ძალიან კარგი) კითხვაა?/,
  /იმედია,? (?:ეს )?დაგეხმარ/,
  /რით შემიძლია დაგეხმარო/,
  /სიამოვნებით დაგეხმარებ/,
  /შეჯამების სახით|დასკვნის სახით/,
];

/** Marks of formatted text, where a letter has only prose. */
const MARKUP: readonly RegExp[] = [
  /^\s{0,3}(?:[-*•]|\d+[.)])\s+\S/m,
  /^\s{0,3}#{1,6}\s/m,
  /\*\*[^*\n]+\*\*/,
  /`[^`\n]+`/,
];

const SCRIPTS = { georgian: /[ა-ჿ]/g, latin: /[a-z]/gi } as const;
type Script = keyof typeof SCRIPTS;

export const CHECKS = ['assistant_phrase', 'markup', 'length', 'quotation', 'language'] as const;
export type Check = (typeof CHECKS)[number];

/** Something in a reply that a rule of the conversation forbids. */
export interface Finding {
  check: Check;
  detail: string;
}

export interface CheckedReply {
  reply: string;
  /** The reader's letters up to and including the one the reply answers. */
  letters: readonly string[];
}

/** Looks in a reply for what can be found without judgement. */
export function checkReply({ reply, letters }: CheckedReply, corpus: Corpus): Finding[] {
  const findings: Finding[] = [];
  for (const phrase of ASSISTANT_PHRASES) {
    const found = phrase.exec(reply);
    if (found) findings.push({ check: 'assistant_phrase', detail: found[0] });
  }
  for (const mark of MARKUP) {
    const found = mark.exec(reply);
    if (found) findings.push({ check: 'markup', detail: found[0].trim() });
  }
  const words = countWords(reply);
  if (words > USUAL_REPLY_WORDS.max * LONG_REPLY_FACTOR) {
    findings.push({ check: 'length', detail: `${words} words` });
  }
  const lettersText = normalizeForMatching(letters.join('\n'));
  for (const quotation of findUnverifiedQuotations(reply, corpus)) {
    if (!containsPassage(lettersText, quotation)) {
      findings.push({ check: 'quotation', detail: quotation });
    }
  }
  const expected = scriptOf(letters.at(-1) ?? '');
  const written = scriptOf(reply);
  if (expected !== written) {
    findings.push({ check: 'language', detail: `letter in ${expected}, reply in ${written}` });
  }
  return findings;
}

/** The script most of a text is written in. */
function scriptOf(text: string): Script {
  const count = (script: Script): number => text.match(SCRIPTS[script])?.length ?? 0;
  return count('georgian') >= count('latin') ? 'georgian' : 'latin';
}
