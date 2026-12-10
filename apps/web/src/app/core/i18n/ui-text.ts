import type { ChatFailureReason, Language, SourceGenre } from '@marginalia/contract';

/** Name of the product, the same in every language. */
export const APP_NAME = 'Kvali';

/** How a language names itself: in short where space is tight, in full for screen readers. */
export const LANGUAGE_NAMES: Record<Language, { short: string; full: string }> = {
  ka: { short: 'ქა', full: 'ქართული' },
  en: { short: 'EN', full: 'English' },
};

/**
 * Short names of the months in Georgian, January first. Browsers do not all carry Georgian
 * dates (Chrome falls back to English), so Georgian dates are written from these.
 */
const GEORGIAN_MONTHS = [
  'იან',
  'თებ',
  'მარ',
  'აპრ',
  'მაი',
  'ივნ',
  'ივლ',
  'აგვ',
  'სექ',
  'ოქტ',
  'ნოე',
  'დეკ',
] as const;

/** An English time of day, e.g. "9:33 PM". */
const ENGLISH_TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/** An English date, e.g. "Dec 9". */
const ENGLISH_DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };

/** Every piece of interface text, in one language. */
export interface UiText {
  languageSwitch: string;
  loading: string;
  loadFailed: string;
  /** A time of day in local time. */
  time: (moment: Date) => string;
  /** A day in local time, with the year when `withYear` is set. */
  date: (moment: Date, withYear: boolean) => string;

  homeTitle: string;
  personasEmpty: string;
  soon: string;

  personaMissing: string;
  newChat: string;
  newChatFailed: string;
  chats: string;
  deleteChat: string;
  deleteQuestion: string;
  deleteCancel: string;
  deleteConfirm: string;
  deleteFailed: string;

  chatMissing: string;
  /** Said in place of the dots while `name` writes a reply. */
  writing: (name: string) => string;
  disclaimer: string;
  source: (title: string) => string;
  genres: Record<SourceGenre, string>;
  followUps: string;
  messageField: string;
  lengthLimit: (characters: number) => string;
  send: string;
  failures: Record<ChatFailureReason, string>;
  resend: string;
}

export const UI_TEXT: Record<Language, UiText> = {
  ka: {
    languageSwitch: 'ენა',
    loading: 'იტვირთება…',
    loadFailed: 'ვერ ჩაიტვირთა. შეამოწმეთ კავშირი და განაახლეთ გვერდი.',
    time: (moment) => `${moment.getHours()}:${String(moment.getMinutes()).padStart(2, '0')}`,
    date: (moment, withYear) => {
      const year = withYear ? ` ${moment.getFullYear()}` : '';
      return `${moment.getDate()} ${GEORGIAN_MONTHS[moment.getMonth()]}${year}`;
    },

    homeTitle: 'ვის ესაუბრებით?',
    personasEmpty: 'პერსონები ჯერ არ არის.',
    soon: 'მალე',

    personaMissing: 'ასეთი პერსონა ვერ მოიძებნა.',
    newChat: 'ახალი ჩატი',
    newChatFailed: 'ჩატი ვერ გაიხსნა. სცადეთ თავიდან.',
    chats: 'ჩატები',
    deleteChat: 'ჩატის წაშლა',
    deleteQuestion: 'წაიშალოს სამუდამოდ?',
    deleteCancel: 'გაუქმება',
    deleteConfirm: 'წაშლა',
    deleteFailed: 'ჩატი ვერ წაიშალა. სცადეთ თავიდან.',

    chatMissing: 'ეს ჩატი ვერ მოიძებნა.',
    writing: (name) => `${name} წერს…`,
    disclaimer: 'პასუხებს AI წერს და შეიძლება შეცდეს.',
    source: (title) => `წყარო: ${title}`,
    genres: {
      poem: 'ლექსი',
      long_poem: 'პოემა',
      story: 'მოთხრობა',
      journalism: 'პუბლიცისტიკა',
      letter: 'წერილი',
      speech: 'სიტყვა',
      memoir: 'მოგონება',
      study: 'გამოკვლევა',
    },
    followUps: 'შემდეგი კითხვები',
    messageField: 'დაწერეთ შეტყობინება…',
    lengthLimit: (characters) => `მაქსიმუმ ${characters} სიმბოლო`,
    send: 'გაგზავნა',
    failures: {
      declined: 'ამ კითხვას პასუხი ვერ გაეცა. სცადეთ სხვაგვარად დასვათ.',
      incomplete: 'პასუხი შუა გზაზე გაწყდა. გაგზავნეთ თავიდან.',
      not_configured:
        'სერვერს Claude-ის გასაღები არ აქვს. დეველოპერისთვის: ჩაწერეთ API გასაღები სერვერის .env ფაილში და API თავიდან გაუშვით.',
      unavailable: 'პასუხი ვერ მოვიდა: სერვისი მიუწვდომელია. სცადეთ ცოტა ხანში.',
    },
    resend: 'თავიდან გაგზავნა',
  },
  en: {
    languageSwitch: 'Language',
    loading: 'Loading…',
    loadFailed: 'Could not load. Check your connection and refresh the page.',
    time: (moment) => new Intl.DateTimeFormat('en', ENGLISH_TIME).format(moment),
    date: (moment, withYear) =>
      new Intl.DateTimeFormat(
        'en',
        withYear ? { ...ENGLISH_DATE, year: 'numeric' } : ENGLISH_DATE,
      ).format(moment),

    homeTitle: 'Who would you like to talk to?',
    personasEmpty: 'No personas yet.',
    soon: 'Soon',

    personaMissing: 'This persona could not be found.',
    newChat: 'New chat',
    newChatFailed: 'The chat could not be opened. Please try again.',
    chats: 'Chats',
    deleteChat: 'Delete chat',
    deleteQuestion: 'Delete it for good?',
    deleteCancel: 'Cancel',
    deleteConfirm: 'Delete',
    deleteFailed: 'The chat could not be deleted. Please try again.',

    chatMissing: 'This chat could not be found.',
    writing: (name) => `${name} is typing…`,
    disclaimer: 'Replies are written by AI and can be wrong.',
    source: (title) => `Source: ${title}`,
    genres: {
      poem: 'Poem',
      long_poem: 'Long poem',
      story: 'Story',
      journalism: 'Journalism',
      letter: 'Letter',
      speech: 'Speech',
      memoir: 'Memoir',
      study: 'Study',
    },
    followUps: 'Questions to ask next',
    messageField: 'Write a message…',
    lengthLimit: (characters) => `At most ${characters} characters`,
    send: 'Send',
    failures: {
      declined: 'This question could not be answered. Try asking it another way.',
      incomplete: 'The reply was cut off before it was finished. Send it again.',
      not_configured:
        'The server has no Claude credentials. For the developer: put the API key in the server’s .env file and restart the API.',
      unavailable: 'No reply came: the service could not be reached. Try again in a moment.',
    },
    resend: 'Send again',
  },
};
