# Where the project stands

What is built, what is being checked, and what comes next. Update this file when a milestone
lands or a plan changes. The reasons behind the choices are in [decisions.md](decisions.md).

_Last updated: 2026-12-10._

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

## Next

1. Measure the changes of 2026-12-10: one full evaluation, run by the owner (about $3.8), set
   against `2026-12-09T20-41-39`. Slices of the three categories would cost nearly as much,
   because each run stores the standing prompt again; see
   [packages/engine/CLAUDE.md](../packages/engine/CLAUDE.md).
2. Before anyone else gets a link:
   - Supabase: Postgres behind the `ConversationStore` interface and the usage ledger.
   - Invite-only sign-in, with the token checked by a NestJS guard.
   - A daily limit for each reader.
   - Hosting.
3. A blind test with two or three readers.

## Waiting on the owner's decision

- Whether the corpus texts may be published in the repository.
- Design items from the export:
  - The dossier screen.
  - Changing the language inside a chat.
  - A personal placeholder in the composer ("Write to Ilia…").
- Corpus leads not used yet:
  - Iona Meunargia's memoir of Ilia; the 1937 scan needs OCR.
  - Volume XIX of the academic edition.
  - The State Council speeches, which exist only in Russian or modern translation.
