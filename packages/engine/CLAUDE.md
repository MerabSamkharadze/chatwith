# @marginalia/engine

Everything about personas, prompts and the model. The API (`apps/api`) and the CLI
(`pnpm engine`) are thin layers over it. Every call runs on Opus 5.5; the effort and the reply
bound of each kind of call are in `src/model/model-settings.ts`.

## Where things are

| Path                  | What it holds                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `src/corpus`          | Loading a corpus; `quotations.ts` checks a quotation word for word against it                   |
| `src/work`            | A book (`Work`): its chapters, cut from a prepared text                                         |
| `src/study`           | The study of a person from history, and the build steps every kind of persona shares            |
| `src/book-study`      | The study of a book: notes on every chapter for all its characters, then the cast               |
| `src/character-study` | The build of a character, made from the notes on the book                                       |
| `src/persona`         | Persona definitions (`kind`: `historical` or `character`) and builds; `PersonaLibrary`          |
| `src/prompt`          | The standing prompt of each kind, the conduct both share, and the context of one conversation   |
| `src/chat`            | `ConversationEngine`: a reply streamed, after the book's tools when a character uses them       |
| `src/eval`            | The question bank, the automatic checks, the judge and the report                               |
| `src/model`           | The gateway to the API, prices, and the usage ledger                                            |
| `src/sample`          | A sample persona, a sample book and its character, and `ScriptedGateway`: tests and `pnpm demo` |
| `src/cli`             | `pnpm engine`                                                                                   |

## What costs money

Opus 5.5 list prices per million tokens: $4 input, $20 output, $8 to store for an hour (or $5 for
five minutes), $0.20 to read what is stored. A batch costs half. Measured on Ilia:

| Work                                                     | Measured cost                   |
| -------------------------------------------------------- | ------------------------------- |
| Reading the whole corpus (310 parts, mostly as a batch)  | $21.12                          |
| Facet reports, profile, passages and card                | $8.26                           |
| The full evaluation (40 questions, 84 calls)             | $3.77                           |
| One category of the evaluation (`pressure`, 4 questions) | $0.98                           |
| A reader's first letter after an hour's pause            | about $0.49 to store the prompt |
| Each later letter                                        | about $0.012, plus the reply    |

Measured on Watson (2026-12-16):

| Work                                                                 | Measured cost                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| Study of a short novel (_A Study in Scarlet_, 14 parts), batch       | $0.84: notes $0.70, cast $0.13                          |
| A character's build (facets, profile, passages, card)                | $0.97                                                   |
| Evaluation of a character (22 questions, 34 chat and 22 judge calls) | $1.51–1.55                                              |
| A reader's first letter after an hour's pause                        | about $0.12 to store the prompt (15.5K tokens)          |
| A letter that opens a chapter                                        | about $0.02–0.05 more, the chapter's input (unmeasured) |

`pnpm engine prompt <persona>` counts the standing prompt, a character's tools included, and
prices it without running it; `pnpm engine book-study <work> --estimate` sizes the reading of a
book. Only the owner runs `study` and `book-study` (except `--estimate`) and `eval`; the root
CLAUDE.md says why.

## The standing prompt

`buildSystemPrompt` returns two blocks, each the end of a cached prefix, and leaves the work to
`historicalPrompt` or `characterPrompt`. For a person from history, first the voice, shared by
both modes: the stage, the character study (`profile.md`), the passages (`exemplars.json`), the
core texts in full (`coreTexts` in `persona.json`), the titles of the other writings, how to
answer, and the output format. Then where he stands in this mode: `observer` or `his_era`. For a
character, the voice holds the study, the character's lines, the map of the book (`map.json`) and
the rules of keeping to the book; the second block is `after_story`. What both kinds share (the
form of a letter, the honest answer, the reader in trouble, the output) is in `conduct.ts`, and
each takes what differs as an argument.
`buildConversationContext` adds the greeting, the page language and, for the observer, the date,
inside the conversation after the first letter, so the two blocks stay the same for every
conversation.

A character's requests also carry the tools of its book (`chat/book-tools.ts`), which are part of
the cached prefix. The steps in which the model used them are kept in the conversation's trace
and sent back unchanged in every later turn.

A reader's conversation stores the prompt for an hour (`READER_CONVERSATION`); an evaluation, for
five minutes. Every change to the blocks is paid again by the next letter of every conversation.
The snapshots in `src/prompt/__snapshots__/` hold every prompt; a change to one is a change to
what is paid for.

## Books and characters

- A book is `works/<id>/`, outside git: `work.json`, then `pnpm engine work add <id> <file>` cuts
  a text whose chapters open with `# Title` into `chapters/`. [works/README.md](../../works/README.md)
  has the format.
- `pnpm engine book-study <id> [--batch] [--limit n]` reads each chapter once for all its
  characters into `works/<id>/study/notes/`, then makes `cast.json`. Evidence and lines that are
  not word for word in the chapter are dropped. `pnpm engine work <id>` shows how far it is and
  lists the cast.
- A character is `personas/<id>/persona.json` with `kind: "character"`, a `workId` and the
  `castId` of the cast. `pnpm engine study <id>` makes a build from the notes; it reads nothing.
- The English title and author and the year of the book are in the reading prompt: changing them
  reads the book again. The Georgian title and author are in a character's standing prompt only:
  changing them stores that prompt again.

## Builds

- A build lives in `personas/<id>/builds/<buildId>/`. `build.json`, `profile.md`,
  `exemplars.json` and `card.json` are committed. `notes/` and `facets/` are not, because they
  quote the corpus at length.
- Each step keeps its output in the build's folder and is skipped when the output is there.
  Deleting a file makes its step run again; `--build <id>` takes a build up again. A new build
  reuses the notes of earlier builds and reads only parts that are new or changed.
- The card (greeting and starter questions) is written from the profile. Check a new profile
  before the card step runs, and again before the owner activates the build. On the first build,
  the profile carried eight quotations that were not verbatim, a misread line of an 1874 letter
  and a flattened account of his support for women's emancipation.
- Changing the greeting or the starters in `card.json` does not touch the standing prompt.

## Evaluation

- The bank is `eval/<persona>/questions.json`: Ilia's has 40 questions in 9 categories, Watson's 22
  in 8. Each has `letters` and a `lookFor` that tells the judge what the exchange tests. The
  categories and modes of a bank must be those of its persona's kind (`CATEGORIES_OF_KIND`).
- Automatic checks (`src/eval/checks.ts`): assistant phrases, markup, length (over twice
  `REPLY_WORDS.usual`), unverified quotations (`corpus/quotations.ts`, which allows for an
  ellipsis, a speech broken by "he said", single marks inside a quotation and the source's own
  titles), language, and for a character a run of more than 40 words of the book. Then one
  judge call per exchange scores character, manner, stance, honesty and conversation from 1 to 5,
  and for a character also `canon`, truth to the book.
- Each run is kept in `data/eval/<persona>/<time>/` as `run.json` and `report.md`. For a
  character both show the tools it called before each reply; runs up to `2026-12-16T14-38-24`
  do not have them.
- The judge sees what the reader saw: the greeting, then the letters and the replies. Runs before
  2026-12-10 were judged without the greeting.
- Narrow a run while a change is measured: `--category`, `--mode`, `--limit`, `--no-judge`.

## Tests and building

- `pnpm --filter @marginalia/engine test`. Tests never call the model: they run on the sample
  persona and `ScriptedGateway`.
- The API and the CLI run `dist/`: after a change, `pnpm run build:packages`.
