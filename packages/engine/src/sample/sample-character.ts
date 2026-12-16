import { writeJson, writeText } from '../files.js';
import type {
  BuildManifest,
  BuiltCard,
  ChapterSummary,
  Exemplar,
} from '../persona/persona-build.js';
import type { CharacterDefinition } from '../persona/persona-definition.js';
import { PersonaLibrary } from '../persona/persona-library.js';
import { buildPaths, personaPaths } from '../persona/persona-paths.js';
import type { Workspace } from '../workspace.js';
import { ELENE_SAYS, SAMPLE_WORK_ID } from './sample-book.js';

export const SAMPLE_CHARACTER_ID = 'elene';
const SAMPLE_CHARACTER_BUILD_ID = 'sample-character-build';

const definition: CharacterDefinition = {
  kind: 'character',
  id: SAMPLE_CHARACTER_ID,
  name: { ka: 'ექიმი ელენე', en: 'Doctor Elene' },
  shortName: { ka: 'ელენე', en: 'Elene' },
  pronoun: 'she',
  role: { ka: 'სანიმუშო წიგნის ექიმი', en: 'the doctor of the sample book' },
  monogram: { ka: 'ე', en: 'E' },
  signature: { ka: 'ელენე', en: 'Elene' },
  workId: SAMPLE_WORK_ID,
  castId: 'elene',
  briefing: { cautions: [] },
};

const buildManifest: BuildManifest = {
  id: SAMPLE_CHARACTER_BUILD_ID,
  createdAt: '2026-01-01T00:00:00.000Z',
  corpusFingerprint: 'sample',
  model: 'scripted',
};

const profile =
  '# ელენე\n\nეს პროფილი ნიმუშია. ნამდვილი პერსონაჟის პროფილს ენის მოდელი წერს წიგნის შესწავლის შემდეგ.\n';

const exemplars: Exemplar[] = [
  { id: 'e1', documentId: 'c03', register: 'warm', passage: ELENE_SAYS },
];

const map: ChapterSummary[] = [
  {
    chapterId: 'c01',
    title: 'პირველი თავი',
    summary: 'ნიკო ქალაქში ჩამოდის და მეზობელს, ექიმ ელენეს, ეცნობა.',
  },
  {
    chapterId: 'c02',
    title: 'მეორე თავი',
    summary: 'ელენე ნიკოს თავისი სოფლის ამბავს უყვება.',
  },
  {
    chapterId: 'c03',
    title: 'მესამე თავი',
    summary: 'ელენე სოფელში ბრუნდება და საავადმყოფოს ხსნის.',
  },
];

const card: BuiltCard = {
  essence: {
    ka: 'გამოგონილი წიგნის ექიმი, რომელიც აჩვენებს, როგორ ესაუბრება მკითხველი წიგნის პერსონაჟს.',
    en: 'The doctor of an invented book, who shows how a reader talks with a character of a book.',
  },
  voice: {
    ka: 'ლაპარაკობს თბილად და მოკლედ, და ყოველთვის ამბობს, რომ ნიმუშია.',
    en: 'Speaks warmly and briefly, and always says that she is a sample.',
  },
  sources: {
    ka: 'სამთავიანი სანიმუშო წიგნი.',
    en: 'A sample book of three chapters.',
  },
  waitingLines: [
    { ka: 'ელენე კალამს იღებს…', en: 'Elene takes up the pen…' },
    { ka: 'ელენე წიგნს ფურცლავს…', en: 'Elene leafs through the book…' },
  ],
  modes: [
    {
      mode: 'after_story',
      greeting: {
        ka: 'მოგესალმებით სოფლიდან. საავადმყოფოში ახლა წყნარი დილაა. მომწერეთ, რაც გნებავთ.',
        en: 'Greetings from the village. It is a quiet morning at the hospital. Write to me about anything.',
      },
      starters: [
        { ka: 'რატომ დაბრუნდით სოფელში?', en: 'Why did you go back to the village?' },
        { ka: 'როგორ არის ნიკო?', en: 'How is Niko?' },
      ],
    },
  ],
};

/** Writes the sample character of the sample book, with a finished build; active when `ready`. */
export async function writeSampleCharacter(workspace: Workspace, ready: boolean): Promise<void> {
  const persona = personaPaths(workspace, SAMPLE_CHARACTER_ID);
  const build = buildPaths(persona, SAMPLE_CHARACTER_BUILD_ID);
  await Promise.all([
    writeJson(persona.definitionFile, definition),
    writeJson(build.manifestFile, buildManifest),
    writeText(build.profileFile, profile),
    writeJson(build.exemplarsFile, exemplars),
    writeJson(build.mapFile, map),
    writeJson(build.cardFile, card),
  ]);
  if (ready) {
    await new PersonaLibrary(workspace).activate(SAMPLE_CHARACTER_ID, SAMPLE_CHARACTER_BUILD_ID);
  }
}
