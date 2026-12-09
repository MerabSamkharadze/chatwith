# Corpus

The texts a persona is built from and checked against. Each persona has one folder, named after
its id.

```
corpus/
  <personaId>/
    manifest.json    the list of documents: what each text is and where it comes from
    texts/<id>.txt   one cleaned plain-text file per document
    raw/             downloaded source files
  inbox/             files waiting to be added
```

None of this is committed. The repository holds the script that builds a corpus and the list of
works it is built from; the texts stay on the machine that built them. See
[Republishing](#republishing) for the reason.

## Documents

An entry of `manifest.json`:

```json
{
  "id": "otaraant-kvrivi",
  "title": "ოთარაანთ ქვრივი",
  "genre": "story",
  "origin": "own",
  "period": "1886–1887",
  "file": "texts/otaraant-kvrivi.txt",
  "source": {
    "name": "ვიკიწყარო — ქართული Wikisource (მონაწილეთა ტრანსკრიფცია)",
    "url": "https://ka.wikisource.org/wiki/...",
    "license": "CC BY-SA 4.0",
    "retrievedOn": "2026-12-09"
  }
}
```

- `id`: the title in lowercase Latin letters, joined by hyphens. The text file carries the same
  name.
- `genre`: `poem`, `long_poem`, `story`, `journalism`, `letter`, `speech`, `memoir` or `study`.
- `origin`: who is speaking in the text.
  - `own`: the person's own writing.
  - `testimony`: what people who knew the person wrote about them.
  - `interpretation`: later commentary and reference works.
- `author`: given for every text that is not the person's own.
- `period`: the year of writing, or the span of years, written as `1861` or `1859–1872`.
- `source`: where the text was taken from, its licence, and the day it was retrieved.

Only `own` text may be quoted as the person's words. A quotation in an answer is checked word for
word against these texts, so a sentence from a memoir or an encyclopedia must never pass for
theirs. Testimony and interpretation inform the study of the person and nothing else.

A text file is UTF-8 with Unix line ends. Paragraphs are separated by one blank line. Verse keeps
its lines, and stanzas are separated by one blank line. The wording is left exactly as the source
gives it, with its spelling and its misprints.

## Ilia Chavchavadze (`ilia`)

| Source                                                                                                                                                                               | Documents                                                                    | Licence                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | --------------------------------------- |
| [Georgian Wikisource](https://ka.wikisource.org/wiki/ავტორი:ილია_ჭავჭავაძე)                                                                                                          | 5 long poems, 5 stories, 35 poems; an essay by Titsian Tabidze (1922)        | CC BY-SA 4.0                            |
| Academic edition of his works, in the [digital library](https://www.nplg.gov.ge/greenstone3/library/collection/akadgam1/page/about) of the National Parliamentary Library of Georgia | 42 poems, 4 stories and scenes, 112 articles, 8 speeches, 40 private letters | Public domain (the author died in 1907) |
| [Georgian Wikipedia](https://ka.wikipedia.org/wiki/ილია_ჭავჭავაძე)                                                                                                                   | the article on him, as plain text                                            | CC BY-SA 4.0                            |

Attribution. The Wikisource texts are transcriptions by the contributors of Georgian Wikisource,
and the article is by the contributors of Georgian Wikipedia. Both are used under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the files made from them stay
under that licence. They were changed: the wiki markup, the page headers and the lists of links
were removed. Every manifest entry links to the page it was taken from.

From the academic edition only the author's text is taken, one section per work. The editors'
notes, variants and commentary are left out, and so are the dates and remarks they set into the
text. The author's own footnotes are kept under the text. Letters the editors restored inside a
word, such as `უ[ფ.]`, stay as printed. Titles of unsigned leading articles are the editors'.

Left out, and why:

- His speeches in the State Council (1906–1907): the edition has the Russian record and a modern
  Georgian translation, which is not his text.
- Volume XV (works only ascribed to him) and the letters the editors call conjectural.
- Letters and papers he wrote in Russian, which the edition gives in modern translation.
- Volume XIX (notebooks, documents, speeches at the bank's meetings): it is laid out differently
  and the script does not read it yet.
- Early and unfinished pieces, and a few articles that hold tables.
- Memoirs of people who knew him: none is taken yet. A memoir may be added when its author died
  more than seventy years ago and the source allows reuse.

The works are listed in `scripts/fetch-corpus/ilia-works.mjs`. More sections of the edition can be
added there, one entry each.

### Republishing

His writings are in the public domain. The Wikisource and Wikipedia texts may be republished under
their licence, with the attribution above. For the academic edition the question is open: the
library's site reserves all rights and names no terms of reuse, and it has not been established
whether a right in the edition or in the digital collection stands in the way of republishing a
selection of its text. The repository is public, so the corpus is kept out of it until that is
settled. So are the reading notes and the facet reports of a build, which quote the texts at
length. To commit them, remove their lines from `.gitignore`.

## Rebuilding

Run from the repository root. Node 22 is enough; nothing is installed.

```
node scripts/fetch-corpus.mjs corpus/ilia              # download what is missing, then build
node scripts/fetch-corpus.mjs corpus/ilia --offline    # build from the files in raw/ only
node scripts/fetch-corpus.mjs corpus/ilia --check      # check the manifest and the texts
node scripts/fetch-corpus.mjs corpus/ilia --discover   # Wikisource pages the list leaves out
node scripts/fetch-corpus.mjs corpus/ilia --contents 5 # sections of a downloaded volume
pnpm engine corpus ilia                                # load the corpus the way the engine does
```

A build writes `texts/` and `manifest.json` again and ends with the check. The script sends one
request at a time and waits between requests.

To drop a work, remove it from the list, delete its entry from `manifest.json` and delete its text
file. A build does not remove anything: an entry it does not produce is taken to be added by hand.

## Adding a document by hand

1. Put the file you have into `corpus/inbox/`.
2. Find out where the text comes from and on what terms it may be used. The author's own writing
   is in the public domain; a transcription or an edition may carry its own licence. A modern
   editor's notes and introductions are not the person's writing: leave them out.
3. Save the cleaned text as `corpus/<personaId>/texts/<id>.txt`, in the form described above.
4. Add an entry to `corpus/<personaId>/manifest.json`, with `source` saying where the text comes
   from and under which licence.
5. Run the check and load the corpus:

   ```
   node scripts/fetch-corpus.mjs corpus/ilia --check
   pnpm engine corpus ilia
   ```

A later build keeps the entries added by hand. They live in `manifest.json` and `texts/`, which
are not committed, so keep a copy of what you add.
