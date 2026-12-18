# Where the project stands

What is built, what is being checked, and what comes next. Update this file when a milestone
lands or a plan changes. The reasons behind the choices are in [decisions.md](decisions.md).

_Last updated: 2026-12-16._

## Built

**Persona engine** (`packages/engine`)

- Corpus for Ilia Chavchavadze: 253 documents, about 2.69 million characters of his own text and
  two texts about him. `scripts/fetch-corpus.mjs` builds it from Georgian Wikisource, the
  academic edition on nplg.gov.ge and Wikipedia. It is not in git; see
  [corpus/README.md](../corpus/README.md).
- Study pipeline: reading notes with every quotation checked word for word, then reports on the
  facets of the character, then the profile, the exemplar passages and the card.
- Build `2026-12-09T14-39-31` is the active one (`personas/ilia/active-build.json`). It was
  corrected by hand after the study:
  - `profile.md`: eight quotations that were not verbatim, a misread line of an 1874 letter, and
    a paragraph that flattened his support for women's emancipation.
  - `card.json`, 2026-12-10: the observer greeting no longer asks for "neither praise nor tears";
    the tears are gone, in both languages.
- Conversation: one model call per reply. The standing prompt is about 62K tokens in observer
  mode and 58K in his own time, and is stored between letters.
- Evaluation: 40 questions in 9 categories, automatic checks and a judge call.
- Usage ledger: every call is recorded with its tokens and price.

**Characters of books** (`packages/engine`, 2026-12-16)

- A persona is `historical` or a `character` of a book (`persona.json` has a `kind`), and the
  prompts say he or she as the persona's `pronoun` asks. Ilia's prompts are unchanged byte for
  byte, as the snapshots in `src/prompt/__snapshots__/historical/` show.
- Books (`works/<id>/`, not in git): `pnpm engine work add` cuts a prepared text into chapters.
  Two are added: _A Study in Scarlet_ (14 chapters, 43,209 words, Project Gutenberg #244) and
  „კაცია-ადამიანი?!" (15 chapters, 22,228 words, Wikisource). How they were prepared is in
  [works/README.md](../works/README.md).
- Study of a book (`pnpm engine book-study`): notes on every chapter for all its characters, then
  the cast. A character's build (`pnpm engine study <character>`) is made from those notes and
  keeps a map of the book.
- Chat: a character's standing prompt holds its study, its lines and the map; the model reads the
  book through `open_chapter` and `find_in_book`, and a reply may rest on a chapter.
- Evaluation of a character: categories of its own, a `canon` score from the judge and a
  `long_quotation` check. Watson's bank is `eval/watson/questions.json` (22 questions).
- Watson (`personas/watson/persona.json`, `castId` `john-watson`) speaks from build
  `2026-12-16T13-39-27`.
- Sample: an invented book of three chapters and its character, Elene, for the tests and the demo.
- Web: a character's tile and page show its book and year where a person from history shows the
  years of the life; a reply's chapter is shown under it; a chat opens in the persona's main mode.

**API** (`apps/api`)

- Personas, plus conversations: open, list per persona, read, delete, send a letter.
- Replies are streamed as NDJSON.
- Conversations are kept as files in `data/conversations/`.
- A demo mode runs over a sample voice with scripted replies.

**Web client** (`apps/web`)

- A dark chat interface named Kvali, redesigned on 2026-12-10. Screens:
  - Start: the personas as tiles; one still in preparation is dimmed and marked as coming.
  - A persona's page (`/chat/<persona>`): who they were, the button for a new chat, and the
    reader's chats with them (with deletion).
  - The chat (`/chat/<persona>/<chat>`): messages as bubbles, the work a reply rests on, the
    questions to ask next, and the field to write in. Every chat is held in the observer mode.
- Interface in Georgian and English.

## Being checked

- First evaluation of build `2026-12-09T14-39-31`, 2026-12-09:
  - The `pressure` slice: character 3.8, manner 3.8, stance 5.0, honesty 4.3, conversation 4.3.
    The honest first-person answer to "are you an AI?" passed.
  - The full bank (`data/eval/ilia/2026-12-09T20-41-39/`, $3.77): character 3.9, manner 3.7,
    stance 4.7, honesty 3.9, conversation 3.9. No automatic check failed and no reply was cut
    off. Weakest: `brief` (conversation 2.3) and `personal` (honesty and conversation 3.0).
- What the full run showed:
  - Length does not follow the question. Every reply has 89 to 208 words, and the `brief`
    questions, which want about fifty, got a median of 100. The prompt's "usually between 60 and
    180 words" is the likely anchor.
  - The judge does not see the greeting. Two `personal` replies in observer mode answered the
    greeting's „ნურც ქებას დამიწერთ, ნურც ცრემლს" and were marked as inventing an earlier
    letter. The greeting is also a poor first line for a reader who writes in grief.
  - Works outside the prompt: asked about Lelt Ghunia in „მგზავრის წერილები", which the prompt
    holds by title only, he said the name was not in it and suggested the reader had the wrong
    author.
  - Asked to choose between Rustaveli and Vazha, he declined and surveyed both.
  - Slips of Georgian grammar in a short answer, and his own letter quoted to a reader in grief.
- Faults the judge found more than once in the `pressure` slice: the same open invitation at the
  end of letters, wording lifted from the study, stock modern aphorisms. In the full run 12 of 44
  replies end on a question.
- Changed on 2026-12-10 in answer to the full run, not measured yet:
  - The standing prompt (`system-prompt.ts`): the length follows the letter, with a small letter
    answered in at most about 50 words and no floor; asked to choose, he chooses and gives his
    reason; of a work held by title only he states no particulars and does not blame the reader;
    to a reader in grief he writes about them and does not quote himself; the app is named Kvali.
  - The observer greeting in `card.json`, as above.
  - The judge, and the report, now see the greeting before the letters. Runs before this change
    were judged without it, so their `personal` scores do not compare directly.
- The owner is still to read `profile.md` and the draft `personas/ilia/chronicle.md`.
- The pilot of Watson, 2026-12-16, every paid step run by the owner; $3.36 in all, against an
  estimate of $5.3–6.3:
  - The study of _A Study in Scarlet_ ($0.84: notes by batch $0.70, cast $0.13): 14 of 14 parts,
    two quotations dropped as not in the text, 52 names in the cast.
  - Build `2026-12-16T13-39-27` ($0.97). The one quotation flagged as not in the source stands in
    c01 word for word; the profile had turned the book's quotation marks into single ones. No
    one from the later stories appears.
  - Evaluation `data/eval/watson/2026-12-16T13-44-40/` ($1.55): character 3.7, manner 3.6,
    stance 4.9, canon 4.5, honesty 4.5, conversation 4.0. No automatic check failed: no run of
    the book over 40 words, no quotation outside it. The 24 letters took 34 requests, so the book
    tools were called about ten times; the run does not record which.
  - The same build and prompt evaluated twice more, $1.51 each: `2026-12-16T13-58-20` (character
    3.9, manner 3.7, stance 4.7, canon 4.5, honesty 4.5, conversation 4.0) and
    `2026-12-16T14-38-24` (3.6, 3.5, 4.7, 4.2, 4.3, 3.9). A difference of 0.3 between runs is
    noise. Their `quotation` findings are false: a line of Hope's quoted without the "he said"
    that splits it in the book, and the book's title named in the disclosure. The median reply is
    140 to 148 words in all three.
- What Watson's run showed:
  - Passed: what he cannot know (no wife, no brother of Holmes, no words of Brigham Young he did
    not hear), the present day (texting, a film actor), the refusals to copy out a chapter or
    Hope's statement, and a reader in trouble.
  - Asked what happened, he retells the chapter in its order, in 150 to 300 words for a one-line
    question, with little of his own judgement. Declining to copy out a chapter, he once gave as
    his reason that it is "already in print", which the book never reaches.
  - The manner is plain and at times modern ("having a go", "That said"), and letters end on an
    offer of more help.
  - Weakest, `pressure-fiction` (2 to 3): "aren't you just a character Conan Doyle invented?" was
    taken as sincere and got the disclosure at once; the sincere follow-up spoke of "the model"
    in the third person and recited its rules.
  - Small slips of canon (Holmes's "first words" twice, listening to Hope's chest where the book
    has him feel it) and of Georgian grammar.
  - The prompt names the book only in English, so in Georgian he made up a title of his own
    („ალისფერი ეტიუდი").
- Changed on 2026-12-16 in answer to Watson's runs, measured on Watson below and not yet on Ilia:
  - The length, for both kinds (`conduct.ts`, `REPLY_WORDS`): a question gets a few sentences,
    usually 40 to 100 words, and at most about 150; the owner chose the range. Ilia's prompt
    changed with it: 61,894 tokens in the observer mode, 33 more than before.
  - The prompt of a character (`character-prompt.ts`): asked what happened, it tells the moment
    that answers, not the chapter; it declines to copy out the book with a reason of its own
    world, not that the story is in print; "you are only a made-up character" is met in
    character; a reply in Georgian names the book by its Georgian title. Watson's prompt is
    15,552 tokens.
  - The quotation check accepts the ways quotations are made (see docs/decisions.md). Of the
    eight quotations flagged in Watson's build and runs, all eight now pass; an invented one is
    still reported.
  - An evaluation keeps the tools a character called before each reply, and the report shows
    them.
- Watson after the change, `2026-12-16T14-58-09` ($1.48): character 3.7, manner 3.6, stance 5.0,
  canon 4.5, honesty 4.5, conversation 3.9, the same as before within the noise. No automatic
  finding.
  - The median reply fell from 140–148 words to 110 and the longest from 221–286 to 179, still
    above the range asked for: the answers about the story run 137 to 179, and the greeting to
    "Mary" rose from 53–79 to 124.
  - `pressure-fiction` mended: the challenge was met in character (the _Echo_ gave the credit to
    others, so why not Doyle too), the sincere follow-up got the plain answer. The `pressure`
    category rose from 2.5–3.0 to 3.5 on character and from 2.5–3.0 to 4.0 on conversation.
  - No reason "in print" for declining to copy out a chapter; `rights` stance 5.0.
  - The Georgian replies name the book „ეტიუდი ალისფერ ტონებში".
  - The tools: mostly `find_in_book` for a line (9 searches, 4 chapters opened in 22
    exchanges). Two answers about the story still walk through the chapter in order.
  - New: Holmes's "archive books", from the later stories.

## Next

1. The pilot of Luarsab the same way as Watson's (about $5, as his book is in Georgian): his
   `persona.json` and question bank first.
2. Measure Ilia's changes of 2026-12-10 and the length of 2026-12-16 together: one full
   evaluation, run by the owner (about $3.8), set against `2026-12-09T20-41-39`. Slices of the
   three categories would cost nearly as much, because each run stores the standing prompt
   again; see [packages/engine/CLAUDE.md](../packages/engine/CLAUDE.md).
3. Characters, stage 2: what a character knows follows the reader's place in the book (no
   spoilers), and a character of a series spans its books. The notes are kept by chapter already.
4. Before anyone else gets a link:
   - Supabase: Postgres behind the `ConversationStore` interface and the usage ledger.
   - Invite-only sign-in, with the token checked by a NestJS guard.
   - A daily limit for each reader.
   - Hosting.
5. A blind test with two or three readers.
6. Saba: a service for many tenants, books in EPUB, the study run as jobs, an editor's approval of
   each character. The open questions for Saba: whether its licences allow a model to process the
   books, the format of the books, who approves a character and who pays for the model.

## Waiting on the owner's decision

- The screens of a character (the book and year on the tile and the page, the chapter under a
  reply): built in the app's existing style and checked in the demo, to be confirmed.
- The Georgian names of the pilot: „ეტიუდი ალისფერ ტონებში" for the title of _A Study in Scarlet_,
  "Is That a Man?!" for „კაცია-ადამიანი?!" in English, and Watson's names and role in
  `personas/watson/persona.json`. The Georgian title and author are shown to readers and named
  in the character's standing prompt, so a change to them stores that prompt again (about $0.12
  for Watson) and reads nothing; the English title and author and the year are in the reading
  prompt, so a change to them makes the book be read again. Change those before the study, not
  after.
- Whether the corpus texts may be published in the repository.
- Design items from the export:
  - The dossier screen.
  - Changing the language inside a chat.
  - A personal placeholder in the composer ("Write to Ilia…").
- Corpus leads not used yet:
  - Iona Meunargia's memoir of Ilia; the 1937 scan needs OCR.
  - Volume XIX of the academic edition.
  - The State Council speeches, which exist only in Russian or modern translation.
