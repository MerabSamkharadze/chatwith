# Kvali

Written conversations with reconstructions of people from history, made by a language model from
what those people left in writing, and of characters of books, made from the book. The repository
and its packages (`@marginalia/*`) keep the project's working name, Marginalia.

The first voice is Ilia Chavchavadze (1837–1907). The question is how faithfully a character can
be rebuilt from what was written. The measure is not whether the replies quote him, but whether
they answer as he would: with his convictions, his temper and his way with a sentence. The first
characters of books are Dr Watson of _A Study in Scarlet_ and Luarsab of Ilia's
„კაცია-ადამიანი?!".

A reconstruction is not the person. Every reply is written by a model (Claude), and the
reconstruction says so when a reader sincerely asks.

## How it works

1. **Corpus.** The writings of a person, and what others recorded about them, are kept as plain
   text with a manifest that names the source and the licence of every document.
2. **Study.** The model reads the corpus part by part and takes notes. Every quotation in the notes
   is checked against the text word for word, and dropped when it is not there. The notes are then
   worked into reports, one side of the character at a time: convictions, values, temper, humour,
   manner and so on. From the reports the model writes a character study; with the study in hand
   it chooses passages that show the person's manner and writes the card that readers see.
   Together these are a _build_.
3. **Conversation.** A reply is one model call. The standing prompt holds the character study, the
   passages, a few writings in full, the titles of the rest, and the rules of the conversation. It
   is stored between letters, so each letter pays mostly for the reply.
4. **Evaluation.** A bank of questions is put to the persona. Automatic checks look for invented
   quotations, assistant phrases, markup and wrong length; a second model call assesses character,
   manner, stance, honesty and conversation.

A person from history speaks in one of two modes. As an **observer** it speaks from today: it has
watched the world since its death and knows what is generally known, and keeps the convictions it
had in life. In **its own time** it knows nothing of what came after.

A **character of a book** is made the same way from a different source:

1. **Book.** The text is cut into chapters (`works/<id>/`, see [works/README.md](works/README.md)).
2. **Study of the book.** The model reads each chapter once, for all its characters: what happens,
   who speaks, what is said of whom. Every piece of evidence and every line is checked against the
   chapter word for word. One more call makes the cast. A second character of the same book needs
   no second reading.
3. **Build of a character.** Reports, a character study, passages and a card, made from the notes
   on that character, as for a person from history.
4. **Conversation.** The standing prompt holds the study, the character's lines and a map of the
   book; to state a particular of the book, the model opens a chapter or searches the book with
   two tools. The book is canon, the character fills only its silences, quotes it briefly and
   speaks from its own world, after the story.

## Layout

| Path                | What it holds                                                                |
| ------------------- | ---------------------------------------------------------------------------- |
| `apps/api`          | NestJS API: personas, conversations, replies streamed as they are written    |
| `apps/web`          | Angular client                                                               |
| `packages/contract` | Shapes exchanged between the API and its clients                             |
| `packages/engine`   | The persona engine: corpus, study, prompt, conversation, evaluation, and CLI |
| `corpus/<persona>`  | Source texts and their manifest ([sources and licences](corpus/README.md))   |
| `works/<work>`      | Books and the study of each (not in git; [the format](works/README.md))      |
| `personas/<id>`     | `persona.json`, `chronicle.md`, and the builds made by the study             |
| `eval/<persona>`    | The question bank of the evaluation                                          |
| `scripts`           | Building the corpus from its sources, and preparing the text of a book       |
| `data`              | Conversations, the usage ledger and evaluation runs (not in git)             |

## Requirements

- Node.js 22.12 or newer and pnpm 11.
- A Claude API key for everything that calls the model. The demonstration needs none.

```sh
pnpm install
```

## Try it without a key

```sh
pnpm demo
```

This starts the API over an invented sample voice with scripted replies, and the web client at
<http://localhost:4200>. It shows the interface and the flow of a conversation; the replies are
placeholders and nothing is spent.

## Run it with the model

1. Copy `.env.example` to `.env` in the root of the repository and put the key in it. The file is
   ignored by git; never commit it.
2. Build the packages, then build the corpus and look at it:

   ```sh
   pnpm run build:packages
   node scripts/fetch-corpus.mjs corpus/ilia
   pnpm engine corpus ilia
   ```

   The texts are not part of the repository. The script downloads them from their sources, one
   request at a time, which takes a few minutes; see [corpus/README.md](corpus/README.md).

3. Make a build. Start with the size of the reading, which costs nothing, then read a few parts and
   look at what they cost before reading the rest:

   ```sh
   pnpm engine study ilia --estimate
   pnpm engine study ilia --limit 6
   pnpm engine usage
   pnpm engine study ilia --build <build-id>
   ```

   Reading is the largest cost. With `--batch` it is sent as a batch at half the price and
   collected by a later run with `--build`, usually within the hour. A study can be stopped and
   taken up again with `--build`: every step keeps its result in the build's folder and is skipped
   when the result is there, so deleting a file makes its step run again. When the corpus changes,
   begin a new build: it keeps the notes of earlier builds and reads only the parts that are new
   or changed.

4. Read `personas/ilia/builds/<build-id>/profile.md`; the reports it was written from are beside
   it in `facets/`. When the study is a fair account of the person, make the build the one people
   talk to:

   ```sh
   pnpm engine activate ilia <build-id>
   ```

5. Start the API and the web client, and open <http://localhost:4200>:

   ```sh
   pnpm dev
   ```

   The web client listens on every network interface, so a phone on the same network opens it at
   the Network address the command prints. The API has no sign-in yet and answers anyone who
   reaches it, so do this only on a network you trust.

## Engine commands

`pnpm engine` lists them. The model is Claude Opus 5.5 throughout.

| Command                                    | Calls the model | Costs money           |
| ------------------------------------------ | --------------- | --------------------- |
| `pnpm engine corpus <persona>`             | no              | no                    |
| `pnpm engine work add <work> <file>`       | no              | no                    |
| `pnpm engine work <work>`                  | no              | no                    |
| `pnpm engine book-study <work> --estimate` | counts tokens   | no                    |
| `pnpm engine book-study <work>`            | yes             | yes: reads the book   |
| `pnpm engine study <persona> --estimate`   | counts tokens   | no                    |
| `pnpm engine study <persona>`              | yes             | yes: the largest cost |
| `pnpm engine activate <persona> <build>`   | no              | no                    |
| `pnpm engine prompt <persona>`             | counts tokens   | no                    |
| `pnpm engine eval <persona>`               | yes             | yes                   |
| `pnpm engine usage`                        | no              | no                    |

Every model call is written to `data/usage.jsonl` with its tokens and its price, and
`pnpm engine usage` adds them up by purpose. Conversations in the web client are in the same ledger
under `chat`.

An evaluation can be narrowed while a prompt is being worked on:

```sh
pnpm engine eval ilia --category politics --limit 4
pnpm engine eval ilia --no-judge
```

Each run is kept in `data/eval/<persona>/<time>/` as `run.json` and a readable `report.md`.

## Development

```sh
pnpm dev            # packages in watch mode, the API and the web client
pnpm test           # all tests
pnpm run lint       # oxlint, type-aware
pnpm run format     # prettier
```

Tests never call the model: they run over the sample voice and a scripted stand-in for it, both in
`@marginalia/engine/sample`.

## Adding material

Put new files for a persona into `corpus/inbox/` and see [corpus/README.md](corpus/README.md) for
how a text becomes a document of the corpus. The texts of a corpus stay on the machine that built
it: the repository holds the script and the list of works, not the works.

A book is added as [works/README.md](works/README.md) describes, and a character of it is a
`personas/<id>/persona.json` with `"kind": "character"`, the book's id and the character's id in
the cast (`personas/watson/persona.json` is one).
