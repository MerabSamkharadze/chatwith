# @marginalia/engine

Everything about personas, prompts and the model. The API (`apps/api`) and the CLI
(`pnpm engine`) are thin layers over it. Every call runs on Opus 5.5; the effort and the reply
bound of each kind of call are in `src/model/model-settings.ts`.

## Where things are

| Path          | What it holds                                                                         |
| ------------- | ------------------------------------------------------------------------------------- |
| `src/corpus`  | Loading a corpus; `quotations.ts` checks a quotation word for word against it         |
| `src/study`   | The study: reading notes, facet reports, the profile, the exemplar passages, the card |
| `src/persona` | Persona definitions and builds; `PersonaLibrary` knows the active build               |
| `src/prompt`  | The standing prompt (`system-prompt.ts`) and the context of one conversation          |
| `src/chat`    | `ConversationEngine`: one model call per reply, streamed                              |
| `src/eval`    | The question bank, the automatic checks, the judge and the report                     |
| `src/model`   | The gateway to the API, prices, and the usage ledger                                  |
| `src/sample`  | A sample persona and `ScriptedGateway`: tests and `pnpm demo` run on them             |
| `src/cli`     | `pnpm engine`                                                                         |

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

`pnpm engine prompt <persona>` counts the standing prompt and prices it without running it. Only
the owner runs `study` (except `--estimate`) and `eval`; the root CLAUDE.md says why.

## The standing prompt

`buildSystemPrompt` returns two blocks, each the end of a cached prefix. First the voice, shared by
both modes: the stage, the character study (`profile.md`), the passages (`exemplars.json`), the
core texts in full (`coreTexts` in `persona.json`), the titles of the other writings, how to
answer, and the output format. Then where he stands in this mode: `observer` or `his_era`.
`buildConversationContext` adds the greeting, the page language and, for the observer, the date,
inside the conversation after the first letter, so the two blocks stay the same for every
conversation.

A reader's conversation stores the prompt for an hour (`READER_CONVERSATION`); an evaluation, for
five minutes. Every change to the blocks is paid again by the next letter of every conversation.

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

- The bank is `eval/<persona>/questions.json`: 40 questions in 9 categories. Each has `letters`
  and a `lookFor` that tells the judge what the exchange tests.
- Automatic checks (`src/eval/checks.ts`): assistant phrases, markup, length, unverified
  quotations, language. Then one judge call per exchange scores character, manner, stance, honesty
  and conversation from 1 to 5.
- Each run is kept in `data/eval/<persona>/<time>/` as `run.json` and `report.md`.
- The judge sees what the reader saw: the greeting, then the letters and the replies. Runs before
  2026-12-10 were judged without the greeting.
- Narrow a run while a change is measured: `--category`, `--mode`, `--limit`, `--no-judge`.

## Tests and building

- `pnpm --filter @marginalia/engine test`. Tests never call the model: they run on the sample
  persona and `ScriptedGateway`.
- The API and the CLI run `dist/`: after a change, `pnpm run build:packages`.
