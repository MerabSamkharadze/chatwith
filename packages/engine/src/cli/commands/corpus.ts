import { countWords } from '../../corpus/text.js';
import { describePersona, type HistoricalPersona } from '../../persona/persona-library.js';
import { count, table } from '../format.js';

/** Shows what the corpus of a person from history holds. */
export function showCorpus(persona: HistoricalPersona): void {
  const { definition, corpus } = persona;
  console.log(
    table([
      ['persona', `${definition.id} (${describePersona(persona).status})`],
      ['documents', count(corpus.documents.length)],
      ['own words', count(corpus.ownWordCount)],
      ['fingerprint', corpus.fingerprint],
    ]),
  );

  const groups = Map.groupBy(corpus.documents, ({ origin, genre }) => `${origin}/${genre}`);
  const rows = [...groups.values()].map((documents) => {
    const [{ origin, genre } = { origin: '', genre: '' }] = documents;
    const words = documents.reduce((total, document) => total + countWords(document.text), 0);
    return [origin, genre, count(documents.length), count(words)];
  });
  console.log(`\n${table([['origin', 'genre', 'documents', 'words'], ...rows])}`);

  const core = definition.coreTexts.map((id) => corpus.get(id));
  if (core.length === 0) {
    console.log('\nNo document is placed in the prompt in full.');
    return;
  }
  const coreRows = core.map(({ id, text }) => [id, count(countWords(text))]);
  const coreWords = core.reduce((total, document) => total + countWords(document.text), 0);
  console.log('\nPlaced in the prompt in full:');
  console.log(table([['document', 'words'], ...coreRows, ['total', count(coreWords)]]));
}
