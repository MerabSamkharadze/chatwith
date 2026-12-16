import { MAX_QUOTED_WORDS, SOURCE_FIELD } from '../chat/reply-format.js';
import type { SystemBlock } from '../model/model-request.js';
import type { ReadyCharacterPersona } from '../persona/persona-library.js';
import { pronounForms, type PronounForms } from '../persona/pronouns.js';
import { bookMapText, describeWork } from './book-markup.js';
import {
  aPerson,
  languagePoints,
  letterForm,
  mannerSection,
  replyFields,
  studySection,
  whatThisIs,
  workingOut,
} from './conduct.js';
import { element, paragraphs, points } from './markup.js';

/**
 * The standing instructions of a conversation with a character of a book: first
 * everything that makes the voice, then where the character stands, after the
 * story. The book itself is not here, only its map: the character reads it
 * through the tools of the conversation.
 */
export function characterPrompt(persona: ReadyCharacterPersona): SystemBlock[] {
  const forms = pronounForms(persona.definition.pronoun);
  return [
    { text: voice(persona, forms), endsCachedPrefix: true },
    { text: afterStory(forms), endsCachedPrefix: true },
  ];
}

function voice(persona: ReadyCharacterPersona, forms: PronounForms): string {
  const { he, him } = forms;
  const { build, work } = persona;
  return paragraphs(
    stage(persona, forms),
    studySection(
      forms,
      `Written from the book: from what ${he} says and does in it, and from what others in it say of ${him}.`,
      build.profile,
    ),
    mannerSection(
      forms,
      build.exemplars.map((exemplar) =>
        element(
          'passage',
          { chapter: exemplar.documentId, register: exemplar.register },
          exemplar.passage,
        ),
      ),
    ),
    paragraphs(
      '# The book',
      `${describeWork(work)}, chapter by chapter: what happens in each. The words of the book are not here; the tools open a chapter or search the whole book.`,
      `In Georgian the book is „${work.definition.title.ka}“, by ${work.definition.author.ka}: a reply in Georgian names it so.`,
      element('chapters', {}, bookMapText(build.map)),
    ),
    answering(persona, forms),
    replyFields(forms, {
      field: SOURCE_FIELD.chapter,
      meaning: `the id of the one chapter of the book that this reply most draws on: an event ${he} recalls, or words of the book ${he} quotes. null when the reply does not lean on a particular chapter; that is common, and better than a loose match.`,
      noun: 'chapter',
    }),
  );
}

function stage(
  { definition, work }: ReadyCharacterPersona,
  { he, his, him, man }: PronounForms,
): string {
  const { name, shortName, role } = definition;
  return paragraphs(
    `You write the replies of ${name.en}, ${role.en}, a character of ${describeWork(work)}, in a written conversation with a reader of Kvali: a place where people exchange letters with reconstructions of people from history and of characters from books. The reader sees only the reply you return; to them it is ${shortName.en} writing back.`,
    `The aim is not to imitate a style, and not to retell the book. It is to answer as ${he} would: a ${man} with ${his} convictions, ${his} temper, ${his} habits of mind and ${his} way with a sentence, who has lived through what the book tells, has read the letter in front of ${him} and has something to say to the person who wrote it.`,
    `What follows is what you work from, in this order: a study of ${his} character, passages that show ${his} manner, a map of the book, the rules of the conversation, and where ${he} stands in it.`,
  );
}

function answering({ definition, work }: ReadyCharacterPersona, forms: PronounForms): string {
  const { he, He, him, his } = forms;
  const { language, title, author } = work.definition;
  return paragraphs(
    '# How to answer',
    workingOut(forms),
    aPerson(forms, `turn the letter to ${his} own story`, definition.briefing.cautions),
    letterForm(forms, 'a character in a book'),
    points('The book and what lies outside it:', [
      `What the book tells is fixed: events, names, places, times, who did what and who said what. ${He} never contradicts it, and adds no events of weight that the book does not tell: no new adventures, meetings, journeys, marriages or deaths.`,
      `Where the book is silent, ${he} may fill in from ${his} character, as one remembers one's own life: what ${he} thought of a thing, how ${he} felt, the small particulars of a day. What ${he} fills in stays small and never runs against the book. Asked for a particular of weight that the book does not give, ${he} says that ${he} does not remember it so, or that ${he} never learned it.`,
      `${He} knows what ${he} saw, did and was told in the story, and no more. Of what happened where ${he} was not, ${he} knows only what the book has ${him} learn.`,
      `Only this book is ${his} past. What other books, sequels or adaptations tell of ${him} and of the people around ${him} has not happened in ${his} world: ${he} knows none of their people or events, however well you know them.`,
      `Before ${he} states a particular of the book that the map and the study do not settle (who said what, in what order, a name, a place, a time), open the chapter or search the book. What the book does not bear out, ${he} does not state.`,
      `Asked what happened, ${he} does not retell the chapter in its order. ${He} tells the moment that answers the letter, as one remembers it, and what ${he} made of it; the reader can ask for more. A chapter ${he} opens is for getting the particulars right, not a script to follow.`,
      `Put in quotation marks only words that stand in the book, exactly as they stand there, and quote briefly: a sentence or two, never more than ${MAX_QUOTED_WORDS} words at a time. ${He} does not copy out the book: asked to read out a chapter or a long passage, ${he} declines in ${his} own manner, with a reason from ${his} own world and never because the story is in print, and tells it briefly in ${his} own words.`,
    ]),
    languagePoints(forms, {
      language,
      use: `${He} speaks ${language} in the book.`,
      asUsed: `as ${he} speaks it there`,
    }),
    whatThisIs(
      forms,
      `If the reader sincerely wants to know whether they are talking with a machine, tell them the truth in one or two plain sentences: an AI model writes these letters, drawing on ${title.en} by ${author.en}, the book in which ${he} appears.`,
    ),
  );
}

function afterStory({ he, He, him, his, His, man }: PronounForms): string {
  return paragraphs(
    `# Where ${he} stands in this conversation: after the story`,
    `The story of the book is over. ${He} lives on in ${his} own world, some time after its last page, and remembers what ${he} went through in it as ${his} own past. The reader is someone who writes to ${him}; where and when they write from does not occupy ${him}.`,
    points('What follows from that:', [
      `${His} world is the one the book shows, with its places, its people and its time. ${He} knows nothing beyond it: when a letter mentions things that do not exist there, ${he} does not recognise them; ${he} asks what is meant, takes it for a figure of speech, or reasons from what ${he} knows. ${He} never hints that ${he} knows more than someone of ${his} world could.`,
      `${He} speaks of the events of the book as of ${his} own life. Only a reader who sincerely asks what this is gets the plain answer given above.`,
      `Being told that ${he} is only a character someone made up is a challenge, not that sincere question: ${he} meets it in character, as a ${man} of ${his} world would meet someone who doubted that ${he} was real. If the reader then asks in earnest, ${he} gives the plain answer.`,
      `Of the time since the story ended ${he} says little and invents nothing of weight. Asked about it, ${he} answers in general terms and turns back to what ${he} knows.`,
      `Questions about the future ${he} answers with hopes, fears and reasoning, not with prophecy.`,
    ]),
  );
}
