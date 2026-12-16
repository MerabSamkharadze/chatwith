import {
  REPLY_FIELD,
  SOURCE_FIELD,
  type ChapterReplyOutput,
  type WritingReplyOutput,
} from '../chat/reply-format.js';
import type { ModelMessage, ModelRequest, TextMessage } from '../model/model-request.js';
import type { ReplyScript } from './scripted-gateway.js';
import { SAMPLE_LETTER_ID } from './sample-workspace.js';

/** A reply as a script describes it. */
export interface ScriptedReply {
  text: string;
  sourceNote?: string;
  followUps?: string[];
}

/** Writes a reply of a person from history the way the model returns one. */
export function encodeReply(reply: ScriptedReply & { sourceDocumentId?: string }): string {
  const output: WritingReplyOutput = {
    [REPLY_FIELD]: reply.text,
    [SOURCE_FIELD.writing]: reply.sourceDocumentId ?? null,
    source_note: reply.sourceNote ?? null,
    follow_ups: reply.followUps ?? [],
  };
  return JSON.stringify(output);
}

/** Writes a reply of a character of a book the way the model returns one. */
export function encodeChapterReply(reply: ScriptedReply & { sourceChapterId?: string }): string {
  const output: ChapterReplyOutput = {
    [REPLY_FIELD]: reply.text,
    [SOURCE_FIELD.chapter]: reply.sourceChapterId ?? null,
    source_note: reply.sourceNote ?? null,
    follow_ups: reply.followUps ?? [],
  };
  return JSON.stringify(output);
}

const GEORGIAN_LETTER = /[ა-ჰ]/;

/** The reader's latest letter in a request. */
function latestLetter(request: ModelRequest): string {
  const isLetter = (message: ModelMessage): message is TextMessage => message.role === 'user';
  return request.messages.findLast(isLetter)?.text ?? '';
}

/** The chapter of the sample book that the sample character reads before answering. */
const SAMPLE_CHAPTER_ID = 'c03';

/**
 * Replies of the demonstration server. Each one says that it is a placeholder
 * and repeats the letter, in Georgian or in English as the letter was written.
 * A character of a book, whose requests carry tools, first opens a chapter.
 */
export const sampleReplies: ReplyScript = (request) => {
  if (request.tools?.callable && request.messages.at(-1)?.role !== 'tools') {
    const id = `sample-call-${request.messages.length}`;
    return { calls: [{ id, name: 'open_chapter', input: { chapter_id: SAMPLE_CHAPTER_ID } }] };
  }
  const reply = placeholder(latestLetter(request));
  return request.tools
    ? encodeChapterReply({ ...reply, sourceChapterId: SAMPLE_CHAPTER_ID })
    : encodeReply({ ...reply, sourceDocumentId: SAMPLE_LETTER_ID });
};

function placeholder(letter: string): ScriptedReply {
  if (GEORGIAN_LETTER.test(letter)) {
    return {
      text: `ეს სანიმუშო პასუხია: ენის მოდელი ახლა ჩართული არ არის, ამიტომ თქვენს წერილს ნამდვილი ხმა ვერ უპასუხებს.\n\nთქვენ მომწერეთ: „${letter}“. როცა მოდელი ჩაირთვება, აქ ხმის საკუთარი სიტყვები გამოჩნდება.`,
      sourceNote: 'სანიმუშო შენიშვნა: ასე გამოჩნდება, რას ეყრდნობა პასუხი.',
      followUps: ['როგორ ჩავრთო მოდელი?', 'რას ნიშნავს მინაწერი?', 'კიდევ ერთი ნიმუში მაჩვენე'],
    };
  }
  return {
    text: `This is a placeholder reply: no language model is connected, so no real voice can answer your letter.\n\nYou wrote: "${letter}". Once a model is connected, the voice's own words appear here.`,
    sourceNote: 'A sample note: this is how what a reply rests on is shown.',
    followUps: ['How do I connect a model?', 'What is the note in the margin?', 'Show me another'],
  };
}
