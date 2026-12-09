import { REPLY_FIELD, type ReplyOutput } from '../chat/reply-format.js';
import type { ModelRequest } from '../model/model-request.js';
import type { ReplyScript } from './scripted-gateway.js';
import { SAMPLE_LETTER_ID } from './sample-workspace.js';

/** A reply as a script describes it. */
export interface ScriptedReply {
  text: string;
  sourceDocumentId?: string;
  sourceNote?: string;
  followUps?: string[];
}

/** Writes a reply the way the model returns one. */
export function encodeReply(reply: ScriptedReply): string {
  const output: ReplyOutput = {
    [REPLY_FIELD]: reply.text,
    source_document_id: reply.sourceDocumentId ?? null,
    source_note: reply.sourceNote ?? null,
    follow_ups: reply.followUps ?? [],
  };
  return JSON.stringify(output);
}

const GEORGIAN_LETTER = /[ა-ჰ]/;

/** The reader's latest letter in a request. */
function latestLetter(request: ModelRequest): string {
  return request.messages.findLast((message) => message.role === 'user')?.text ?? '';
}

/**
 * Replies of the demonstration server. Each one says that it is a placeholder
 * and repeats the letter, in Georgian or in English as the letter was written.
 */
export const sampleReplies: ReplyScript = (request) => {
  const letter = latestLetter(request);
  if (GEORGIAN_LETTER.test(letter)) {
    return encodeReply({
      text: `ეს სანიმუშო პასუხია: ენის მოდელი ახლა ჩართული არ არის, ამიტომ თქვენს წერილს ნამდვილი ხმა ვერ უპასუხებს.\n\nთქვენ მომწერეთ: „${letter}“. როცა მოდელი ჩაირთვება, აქ ხმის საკუთარი სიტყვები გამოჩნდება.`,
      sourceDocumentId: SAMPLE_LETTER_ID,
      sourceNote: 'სანიმუშო შენიშვნა: ასე გამოჩნდება, რომელ ნაწერს ეყრდნობა პასუხი.',
      followUps: ['როგორ ჩავრთო მოდელი?', 'რას ნიშნავს მინაწერი?', 'კიდევ ერთი ნიმუში მაჩვენე'],
    });
  }
  return encodeReply({
    text: `This is a placeholder reply: no language model is connected, so no real voice can answer your letter.\n\nYou wrote: "${letter}". Once a model is connected, the voice's own words appear here.`,
    sourceDocumentId: SAMPLE_LETTER_ID,
    sourceNote: 'A sample note: this is how the writing behind a reply is shown.',
    followUps: ['How do I connect a model?', 'What is the note in the margin?', 'Show me another'],
  });
};
