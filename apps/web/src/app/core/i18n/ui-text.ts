import type {
  ChatFailureReason,
  ConversationMode,
  Language,
  SourceDepth,
  SourceGenre,
} from '@marginalia/contract';

/** Name of the product, the same in every language. */
export const APP_NAME = 'Marginalia';

/** How a language names itself: in short where space is tight, in full for screen readers. */
export const LANGUAGE_NAMES: Record<Language, { short: string; full: string }> = {
  ka: { short: 'ქა', full: 'ქართული' },
  en: { short: 'EN', full: 'English' },
};

/**
 * Names of the months in Georgian, January first. Browsers do not all carry Georgian dates
 * (Chrome falls back to English), so Georgian dates are written from these.
 */
const GEORGIAN_MONTHS = [
  'იანვარი',
  'თებერვალი',
  'მარტი',
  'აპრილი',
  'მაისი',
  'ივნისი',
  'ივლისი',
  'აგვისტო',
  'სექტემბერი',
  'ოქტომბერი',
  'ნოემბერი',
  'დეკემბერი',
] as const;

/** An English date with its time, e.g. "December 9 at 9:33 PM". */
const ENGLISH_DATE_TIME: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
};

/** How a conversation mode is named; `lifespan` is the persona's years, e.g. "1837–1907". */
interface ModeText {
  title: string;
  /** Second line of the mode on the profile. */
  hint: (lifespan: string) => string;
  /** Line under the name while a conversation in this mode is open. */
  status: (lifespan: string) => string;
}

/** Every piece of interface text, in one language. */
export interface UiText {
  languageSwitch: string;
  loading: string;
  loadFailed: string;
  /** A moment in local time: day, month and time, with the year when `withYear` is set. */
  dateTime: (moment: Date, withYear: boolean) => string;

  archive: string;
  voicesTitle: string;
  voicesEmpty: string;
  openProfile: string;
  preparing: string;

  personaMissing: string;
  stampKind: string;
  stampSimulation: string;
  mannerLabel: string;
  sourcesLabel: string;
  depth: Record<SourceDepth, string>;
  modeLabel: string;
  modes: Record<ConversationMode, ModeText>;
  startersLabel: string;
  conversationsLabel: string;
  messageCount: (count: number) => string;
  deleteConversation: string;
  deleteQuestion: string;
  deleteCancel: string;
  deleteConfirm: string;
  deleteFailed: string;
  start: string;
  startFailed: string;
  preparingNote: string;

  backToProfile: string;
  conversationMissing: string;
  conversationLanguage: (language: string) => string;
  writing: string;
  disclaimer: string;
  disclaimerMore: string;
  source: (title: string) => string;
  toneOnly: string;
  genres: Record<SourceGenre, string>;
  followUps: string;
  messageField: string;
  lengthLimit: (characters: number) => string;
  send: string;
  voiceInput: string;
  soon: string;
  failures: Record<ChatFailureReason, string>;
  resend: string;
}

export const UI_TEXT: Record<Language, UiText> = {
  ka: {
    languageSwitch: 'ენა',
    loading: 'იტვირთება…',
    loadFailed: 'ვერ ჩაიტვირთა. შეამოწმეთ კავშირი და განაახლეთ გვერდი.',
    dateTime: (moment, withYear) => {
      const year = withYear ? ` ${moment.getFullYear()}` : '';
      const minutes = String(moment.getMinutes()).padStart(2, '0');
      return `${moment.getDate()} ${GEORGIAN_MONTHS[moment.getMonth()]}${year}, ${moment.getHours()}:${minutes}`;
    },

    archive: 'არქივი',
    voicesTitle: 'ვისთან ისაუბრებთ?',
    voicesEmpty: 'არქივი ჯერ ცარიელია.',
    openProfile: 'გაცნობა',
    preparing: 'მზადდება',

    personaMissing: 'ასეთი პიროვნება არქივში არ არის.',
    stampKind: 'ისტორიული',
    stampSimulation: 'AI სიმულაცია',
    mannerLabel: 'მანერა',
    sourcesLabel: 'წყაროები',
    depth: {
      rich: 'მდიდარი წყაროები',
      moderate: 'საშუალო წყაროები',
      thin: 'მწირი წყაროები',
    },
    modeLabel: 'ეპოქის რეჟიმი',
    modes: {
      observer: {
        title: 'დღეს',
        hint: () => 'მისი ხედვით',
        status: () => 'ეპოქა: დღეს',
      },
      his_era: {
        title: 'მისი ეპოქა',
        hint: (lifespan) => `${lifespan} წლებიდან`,
        status: (lifespan) => `ეპოქა: ${lifespan}`,
      },
    },
    startersLabel: 'დაიწყეთ კითხვით',
    conversationsLabel: 'თქვენი საუბრები',
    messageCount: (count) => `${count} წერილი`,
    deleteConversation: 'საუბრის წაშლა',
    deleteQuestion: 'წაიშალოს სამუდამოდ?',
    deleteCancel: 'გაუქმება',
    deleteConfirm: 'წაშლა',
    deleteFailed: 'საუბარი ვერ წაიშალა. სცადეთ თავიდან.',
    start: 'საუბრის დაწყება',
    startFailed: 'საუბრის დაწყება ვერ მოხერხდა. სცადეთ თავიდან.',
    preparingNote: 'ჯერ წყაროებიდან იკრიბება. შემოწმების შემდეგ გაიხსნება.',

    backToProfile: 'პროფილზე დაბრუნება',
    conversationMissing: 'ეს საუბარი ვერ მოიძებნა.',
    conversationLanguage: (language) => `საუბრის ენა: ${language}`,
    writing: 'წერს…',
    disclaimer: 'AI სიმულაცია · არა ზუსტი ციტატები',
    disclaimerMore:
      'პასუხებს AI ქმნის მისი ნაწერებისა და მის შესახებ წყაროების მიხედვით. ეს მისი სიტყვები არ არის და შეიძლება შეცდომებს შეიცავდეს.',
    source: (title) => `წყარო: ${title}`,
    toneOnly: 'კონკრეტულ ტექსტს არ ეყრდნობა — მხოლოდ ტონს.',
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
    voiceInput: 'ხმოვანი შეტყობინება — მალე',
    soon: 'მალე',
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
    dateTime: (moment, withYear) =>
      new Intl.DateTimeFormat(
        'en',
        withYear ? { ...ENGLISH_DATE_TIME, year: 'numeric' } : ENGLISH_DATE_TIME,
      ).format(moment),

    archive: 'Archive',
    voicesTitle: 'Who will you talk to?',
    voicesEmpty: 'The archive is empty for now.',
    openProfile: 'View profile',
    preparing: 'In preparation',

    personaMissing: 'There is no such person in the archive.',
    stampKind: 'Historical',
    stampSimulation: 'AI simulation',
    mannerLabel: 'Voice',
    sourcesLabel: 'Sources',
    depth: {
      rich: 'Rich sources',
      moderate: 'Moderate sources',
      thin: 'Thin sources',
    },
    modeLabel: 'Era mode',
    modes: {
      observer: {
        title: 'Today',
        hint: () => 'Through his eyes',
        status: () => 'Era: today, his mind',
      },
      his_era: {
        title: 'His era',
        hint: (lifespan) => `Speaking from ${lifespan}`,
        status: (lifespan) => `Era: ${lifespan}`,
      },
    },
    startersLabel: 'Try asking',
    conversationsLabel: 'Your conversations',
    messageCount: (count) => (count === 1 ? '1 letter' : `${count} letters`),
    deleteConversation: 'Delete conversation',
    deleteQuestion: 'Delete it for good?',
    deleteCancel: 'Cancel',
    deleteConfirm: 'Delete',
    deleteFailed: 'The conversation could not be deleted. Please try again.',
    start: 'Begin the conversation',
    startFailed: 'The conversation could not be started. Please try again.',
    preparingNote: 'Still being assembled from its sources. It opens once it has been checked.',

    backToProfile: 'Back to profile',
    conversationMissing: 'This conversation could not be found.',
    conversationLanguage: (language) => `Conversation language: ${language}`,
    writing: 'writing…',
    disclaimer: 'AI simulation · not exact quotes',
    disclaimerMore:
      'Replies are generated by AI from this person’s writing and from sources about them. They are not real quotes and can contain mistakes.',
    source: (title) => `Source: ${title}`,
    toneOnly: 'Not tied to one text — tone only.',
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
    voiceInput: 'Voice messages — coming soon',
    soon: 'Soon',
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
