import { join } from 'node:path';
import { CORPUS_MANIFEST_FILE } from '../corpus/corpus.js';
import type { CorpusManifest } from '../corpus/document.js';
import { writeJson, writeText } from '../files.js';
import type { BuildManifest, BuiltCard, Exemplar } from '../persona/persona-build.js';
import type { HistoricalDefinition } from '../persona/persona-definition.js';
import { PersonaLibrary } from '../persona/persona-library.js';
import { buildPaths, personaPaths } from '../persona/persona-paths.js';
import { workspaceAt, type Workspace } from '../workspace.js';
import { writeSampleBook } from './sample-book.js';
import { writeSampleCharacter } from './sample-character.js';

export const SAMPLE_PERSONA_ID = 'sample';
export const SAMPLE_LETTER_ID = 'pirveli-tserili';
const SAMPLE_POEM_ID = 'gazapkhulis-leksi';
const SAMPLE_BUILD_ID = 'sample-build';

const SOURCE = {
  name: 'Marginalia sample material',
  url: 'https://example.org/marginalia-sample',
  license: 'CC0 1.0',
  retrievedOn: '2026-01-01',
};

const definition: HistoricalDefinition = {
  kind: 'historical',
  id: SAMPLE_PERSONA_ID,
  name: { ka: 'სანიმუშო ხმა', en: 'A Sample Voice' },
  shortName: { ka: 'ნიმუში', en: 'the Sample' },
  pronoun: 'he',
  born: 1820,
  died: 1890,
  places: { ka: 'გამოგონილი ქალაქი', en: 'An invented town' },
  role: { ka: 'გამოგონილი მწერალი', en: 'an invented writer' },
  monogram: { ka: 'ს', en: 'S' },
  signature: { ka: 'ნიმუში', en: 'Sample' },
  briefing: {
    language: 'Georgian',
    homeland: 'an invented country',
    eraVantage: 'the spring of 1890, in an invented town',
    cautions: [],
  },
  coreTexts: [SAMPLE_LETTER_ID],
};

const manifest: CorpusManifest = {
  personaId: SAMPLE_PERSONA_ID,
  documents: [
    {
      id: SAMPLE_LETTER_ID,
      title: 'პირველი წერილი',
      genre: 'letter',
      origin: 'own',
      period: '1885',
      file: `texts/${SAMPLE_LETTER_ID}.txt`,
      source: SOURCE,
    },
    {
      id: SAMPLE_POEM_ID,
      title: 'გაზაფხულის ლექსი',
      genre: 'poem',
      origin: 'own',
      period: '1860',
      file: `texts/${SAMPLE_POEM_ID}.txt`,
      source: SOURCE,
    },
  ],
};

const texts: Readonly<Record<string, string>> = {
  [SAMPLE_LETTER_ID]:
    'ეს წერილი არავის დაუწერია: იგი ნიმუშია და მხოლოდ იმას აჩვენებს, როგორ ინახება ხმის ნაწერი.\n\nნამდვილი ხმის წერილში აქ მისი საკუთარი სიტყვები იქნებოდა.\n',
  [SAMPLE_POEM_ID]: 'ნიმუშის პირველი სტრიქონი,\nნიმუშის მეორე სტრიქონი.\n',
};

const buildManifest: BuildManifest = {
  id: SAMPLE_BUILD_ID,
  createdAt: '2026-01-01T00:00:00.000Z',
  corpusFingerprint: 'sample',
  model: 'scripted',
};

const profile =
  '# სანიმუშო ხმა\n\nეს პროფილი ნიმუშია. ნამდვილი ხმის პროფილს ენის მოდელი წერს მისი ნაწერების შესწავლის შემდეგ.\n';

const exemplars: Exemplar[] = [
  {
    id: 'e1',
    documentId: SAMPLE_LETTER_ID,
    register: 'plain',
    passage: 'ნამდვილი ხმის წერილში აქ მისი საკუთარი სიტყვები იქნებოდა.',
  },
];

const card: BuiltCard = {
  essence: {
    ka: 'გამოგონილი ხმა, რომელიც აჩვენებს, როგორ გამოიყურება მიმოწერა, სანამ ენის მოდელი ჩაირთვება.',
    en: 'An invented voice that shows what a correspondence looks like before a language model is connected.',
  },
  voice: {
    ka: 'ლაპარაკობს მოკლედ და პირდაპირ, და ყოველთვის ამბობს, რომ ნიმუშია.',
    en: 'Speaks briefly and plainly, and always says that it is a sample.',
  },
  sources: {
    ka: 'ორი სანიმუშო ნაწერი: ერთი წერილი და ერთი ლექსი.',
    en: 'Two sample writings: one letter and one poem.',
  },
  waitingLines: [
    { ka: 'ნიმუში კალამს იღებს…', en: 'The sample takes up the pen…' },
    { ka: 'ნიმუში ფიქრობს…', en: 'The sample is thinking…' },
  ],
  modes: [
    {
      mode: 'observer',
      greeting: {
        ka: 'მოგესალმებით. მე სანიმუშო ხმა ვარ და დღევანდელ დღეს ვხედავ. მომწერეთ, რაც გნებავთ.',
        en: 'Welcome. I am a sample voice, and I can see the present day. Write to me about anything.',
      },
      starters: [
        { ka: 'რა არის ეს ადგილი?', en: 'What is this place?' },
        { ka: 'როგორ მუშაობს მიმოწერა?', en: 'How does the correspondence work?' },
      ],
    },
    {
      mode: 'his_era',
      greeting: {
        ka: 'მოგესალმებით. მე სანიმუშო ხმა ვარ და ჩემი დროიდან გწერთ. მომწერეთ, რაც გნებავთ.',
        en: 'Welcome. I am a sample voice, writing from my own time. Write to me about anything.',
      },
      starters: [
        { ka: 'რომელი წელია თქვენთან?', en: 'What year is it where you are?' },
        { ka: 'რას წერთ ახლა?', en: 'What are you writing now?' },
      ],
    },
  ],
};

export interface SampleWorkspaceOptions {
  /** Whether the builds of the personas are active, so that they can be talked to. */
  ready: boolean;
}

/**
 * Writes a small workspace into `root`: one invented person from history with
 * writings and a finished build, and one invented book with a character that
 * has a finished build. Tests and the demonstration server use it in place of
 * real material.
 */
export async function writeSampleWorkspace(
  root: string,
  { ready }: SampleWorkspaceOptions = { ready: true },
): Promise<Workspace> {
  const workspace = workspaceAt(root);
  const persona = personaPaths(workspace, SAMPLE_PERSONA_ID);
  const build = buildPaths(persona, SAMPLE_BUILD_ID);
  await Promise.all([
    writeSampleBook(workspace),
    writeJson(persona.definitionFile, definition),
    writeJson(join(persona.corpusDir, CORPUS_MANIFEST_FILE), manifest),
    ...manifest.documents.map((document) =>
      writeText(join(persona.corpusDir, document.file), texts[document.id] ?? ''),
    ),
    writeJson(build.manifestFile, buildManifest),
    writeText(build.profileFile, profile),
    writeJson(build.exemplarsFile, exemplars),
    writeJson(build.cardFile, card),
  ]);
  await writeSampleCharacter(workspace, ready);
  if (ready) await new PersonaLibrary(workspace).activate(SAMPLE_PERSONA_ID, SAMPLE_BUILD_ID);
  return workspace;
}
