# Works

The books whose characters can be talked to. Each book has one folder, named after its id.

```
works/
  <workId>/
    work.json        what the book is and where its text comes from
    chapters.json    the chapters in the order of reading
    chapters/<id>.txt
    study/           the notes on every chapter and the cast (pnpm engine book-study)
```

None of this is committed, as with the corpus ([corpus/README.md](../corpus/README.md)): the
books of a catalogue are not all free, and the notes quote the book at length.

## Adding a book

1. Write `works/<workId>/work.json`:

   ```json
   {
     "id": "a-study-in-scarlet",
     "title": { "ka": "ეტიუდი ალისფერ ტონებში", "en": "A Study in Scarlet" },
     "author": { "ka": "არტურ კონან დოილი", "en": "Arthur Conan Doyle" },
     "year": 1887,
     "language": "English",
     "source": {
       "name": "Project Gutenberg, eBook #244",
       "url": "https://www.gutenberg.org/ebooks/244",
       "license": "Public domain",
       "retrievedOn": "2026-12-16"
     }
   }
   ```

   The English title and author and the year are in the prompt that reads the book: changing them
   later reads the book again. The Georgian title is shown only to readers.

2. Prepare the text as plain UTF-8: every chapter opens with a line `# Title`, nothing stands
   before the first one, and paragraphs are separated by a blank line. The wording stays as the
   edition has it; quotations are checked against it word for word.

3. `pnpm engine work add <workId> <file>` cuts it into chapters `c01`, `c02`, … and
   `pnpm engine work <workId>` shows them. Both cost nothing. Adding the text again replaces the
   chapters, and a changed chapter is read again by the next `book-study`.

## The books of the pilot

- `a-study-in-scarlet`: the Project Gutenberg text (#244), prepared by
  [scripts/prepare-a-study-in-scarlet.mjs](../scripts/prepare-a-study-in-scarlet.mjs). It takes
  out the Gutenberg header and footer, the table of contents and the underscores of italics, joins
  each paragraph onto one line, titles each chapter "Part I, Chapter III. The Lauriston Gardens
  Mystery", and puts the note that opens each part into its first chapter. 14 chapters, 43,209
  words.
- `katsia-adamiani`: „კაცია-ადამიანი?!" as it stands in Ilia's corpus
  (`corpus/ilia/texts/katsia-adamiani.txt`, from Georgian Wikisource, CC BY-SA 4.0), with
  `# შესავალი` above the introduction and `# ` before the number of each chapter, I to XIV.
  15 chapters, 22,228 words.
