import { REPLY_WORDS } from '../chat/reply-format.js';
import { findUnverifiedQuotations, type PassageSource } from '../corpus/quotations.js';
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

/** Words of a copied run shown in a finding. */
const COPIED_WORDS_SHOWN = 12;

export const CHECKS = [
  'assistant_phrase',
  'markup',
  'length',
  'quotation',
  'long_quotation',
  'language',
] as const;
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

/** What a reply is checked against. */
export interface CheckSource {
  /** The texts the persona may quote. */
  passages: PassageSource;
  /** The longest run of their words a reply may carry; `null` when it may quote at any length. */
  maxQuotedWords: number | null;
}

/** Looks in a reply for what can be found without judgement. */
export function checkReply(
  { reply, letters }: CheckedReply,
  { passages, maxQuotedWords }: CheckSource,
): Finding[] {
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
  if (words > REPLY_WORDS.usual * LONG_REPLY_FACTOR) {
    findings.push({ check: 'length', detail: `${words} words` });
  }
  const lettersText = normalizeForMatching(letters.join('\n'));
  for (const quotation of findUnverifiedQuotations(reply, passages)) {
    if (!containsPassage(lettersText, quotation)) {
      findings.push({ check: 'quotation', detail: quotation });
    }
  }
  if (maxQuotedWords !== null) {
    for (const run of copiedRuns(reply, passages, maxQuotedWords)) {
      const shown =
        run.length > COPIED_WORDS_SHOWN
          ? `${run.slice(0, COPIED_WORDS_SHOWN).join(' ')}…`
          : run.join(' ');
      findings.push({ check: 'long_quotation', detail: `${run.length} words: ${shown}` });
    }
  }
  const expected = scriptOf(letters.at(-1) ?? '');
  const written = scriptOf(reply);
  if (expected !== written) {
    findings.push({ check: 'language', detail: `letter in ${expected}, reply in ${written}` });
  }
  return findings;
}

/**
 * The runs of more than `limit` words of a reply that stand word for word in
 * the passages, each as its words, quotation marks or not.
 */
function copiedRuns(reply: string, passages: PassageSource, limit: number): string[][] {
  const words = reply.split(/\s+/).filter((word) => word.length > 0);
  const stands = (start: number, end: number) =>
    passages.hasPassage(words.slice(start, end).join(' '));
  const runs: string[][] = [];
  let start = 0;
  while (start + limit < words.length) {
    let end = start + limit + 1;
    if (!stands(start, end)) {
      start += 1;
      continue;
    }
    while (end < words.length && stands(start, end + 1)) end += 1;
    runs.push(words.slice(start, end));
    start = end;
  }
  return runs;
}

/** The script most of a text is written in. */
function scriptOf(text: string): Script {
  const count = (script: Script): number => text.match(SCRIPTS[script])?.length ?? 0;
  return count('georgian') >= count('latin') ? 'georgian' : 'latin';
}
