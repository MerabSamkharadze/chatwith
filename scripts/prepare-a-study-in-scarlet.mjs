// Turns the Project Gutenberg text of A Study in Scarlet (#244) into the prepared
// form of `pnpm engine work add`: one "# Title" line per chapter, paragraphs on one
// line each, separated by one blank line. The wording is left as it is; only the
// Gutenberg header and footer, the table of contents and the underscores that mark
// italics are taken out. A part's note (who narrates it, or its name) opens the
// first chapter of the part.
// Usage: node scripts/prepare-a-study-in-scarlet.mjs <pg244.txt> <out.txt>
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
const raw = readFileSync(input, 'utf8').replace(/\r\n?/g, '\n');
const body = raw.slice(
  raw.indexOf('\n', raw.indexOf('*** START OF')) + 1,
  raw.indexOf('*** END OF'),
);
const lines = body.split('\n').map((line) => line.trim());
// The text proper begins with the part heading that follows the table of contents.
const first = lines.findIndex((line, index) => line === 'PART I.' && lines[index + 1] === '');

const SMALL_WORDS = new Set(['a', 'of', 'the', 'to', 'in', 'on', 'for', 'with', 'and']);
const titleCase = (title) =>
  title
    .toLowerCase()
    .replace(/\.$/, '')
    .split(' ')
    .map((word, index) => {
      if (/^([a-z]\.)+[a-z]\.?$/.test(word)) return `${word.toUpperCase().replace(/\.$/, '')}.`;
      if (index > 0 && SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
const clean = (line) => line.replaceAll('_', '');

const out = [];
let part = '';
let partNote = [];
let inPartNote = false;
let paragraph = [];
let chapters = 0;
const flush = () => {
  if (paragraph.length > 0) out.push(clean(paragraph.join(' ')), '');
  paragraph = [];
};

for (let index = first; index < lines.length; index += 1) {
  const line = lines[index];
  const partHeading = /^PART (I|II)\.$/.exec(line);
  const chapterHeading = /^CHAPTER ([IVX]+)\.$/.exec(line);
  if (partHeading) {
    flush();
    part = partHeading[1];
    partNote = [];
    inPartNote = true;
  } else if (chapterHeading) {
    flush();
    chapters += 1;
    const title = titleCase(lines[index + 1]);
    index += 1;
    out.push(`# Part ${part}, Chapter ${chapterHeading[1]}. ${title}`, '');
    if (inPartNote && partNote.length > 0) out.push(clean(partNote.join(' ')), '');
    inPartNote = false;
  } else if (inPartNote) {
    if (line !== '') partNote.push(line);
  } else if (line === '') {
    flush();
  } else {
    paragraph.push(line);
  }
}
flush();

writeFileSync(
  output,
  `${out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()}\n`,
);
console.log(`${chapters} chapters written to ${output}`);
