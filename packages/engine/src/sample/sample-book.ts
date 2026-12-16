import { writeJson } from '../files.js';
import type { WorkDefinition } from '../work/work.js';
import { writeWorkText } from '../work/chapter-text.js';
import { workPaths } from '../work/work-paths.js';
import type { Workspace } from '../workspace.js';

export const SAMPLE_WORK_ID = 'sample-book';

/** Words of Elene in the sample book, as it gives them. */
export const ELENE_SAYS = 'ნუ დაივიწყებ, ნიკო, რომ კარგი მეზობელი ნახევარი ოჯახია.';

const definition: WorkDefinition = {
  id: SAMPLE_WORK_ID,
  title: { ka: 'სანიმუშო წიგნი', en: 'A Sample Book' },
  author: { ka: 'მარგინალია', en: 'Marginalia' },
  year: 1900,
  language: 'Georgian',
  source: {
    name: 'Marginalia sample material',
    url: 'https://example.org/marginalia-sample',
    license: 'CC0 1.0',
    retrievedOn: '2026-01-01',
  },
};

/** The book as it is prepared for adding: every chapter opens with a line `# Title`. */
export const SAMPLE_BOOK_TEXT = `# პირველი თავი

იმ ზამთარს მე, ნიკო, ქალაქში ჩამოვედი და ბინა ვიქირავე ძველ უბანში.

მეზობლად ელენე ცხოვრობდა, ექიმი, რომელიც ყოველ დილას ადრე დგებოდა.

— ახალი მეზობელი ხართ? — მკითხა ელენემ კიბეზე. — აქ ზამთარი გრძელია, მაგრამ ხალხი კეთილია.

# მეორე თავი

ერთ საღამოს ელენემ ჩაი შემომთავაზა და თავისი სოფლის ამბავი მომიყვა.

— ბავშვობაში მამაჩემი მეუბნებოდა: სიტყვა საქმით უნდა გაამართლო, — თქვა მან.

მე მაშინ ვიფიქრე, რომ ეს სიტყვები მისი მთელი ცხოვრების წესი იყო.

# მესამე თავი

გაზაფხულზე ელენე სოფელში დაბრუნდა, სადაც საავადმყოფო გახსნა.

წასვლის წინ მითხრა: — ${ELENE_SAYS}

მე ქალაქში დავრჩი და ხშირად ვწერდი მას წერილებს.
`;

/** Writes the sample book into a workspace, as `pnpm engine work add` would. */
export async function writeSampleBook(workspace: Workspace): Promise<void> {
  const paths = workPaths(workspace, SAMPLE_WORK_ID);
  await writeJson(paths.definitionFile, definition);
  await writeWorkText(paths, SAMPLE_BOOK_TEXT);
}
