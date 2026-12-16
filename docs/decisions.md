# Decisions

Choices already made, with the reason for each. Reopen one only with a new reason, and record the
new decision here with its date. Where the project stands is in [status.md](status.md).

## The product

**The app is called Kvali** (2026-12-10). The owner named it. Its working name was Marginalia,
which the repository and the package scope `@marginalia/*` keep for now; renaming them is a
change of its own.

**One persona first, measured before growing** (2026-12-09; reopened 2026-12-16, see the next
decision). Ilia Chavchavadze alone, until the evaluation shows how faithfully a character can be
rebuilt from a corpus. The persona builder stays general, so that later voices, including ones
readers build from their own sources, use the same engine.

**Characters of books, Watson first** (2026-12-16). The owner wants any character of any book to be
talked to, and the project to be built into the Saba app over its catalogue. A persona is now of a
kind: `historical` (Ilia) or `character`, a character of a book rebuilt from the book. The pilot
is Dr Watson of _A Study in Scarlet_ (the English original, in the public domain), then Luarsab
Tatkaridze of Ilia's „კაცია-ადამიანი?!". Ilia's prompts stay byte for byte as they were.

**Text only** (2026-12-09). Letters, no audio voice; the composer has no microphone.

**NestJS API, Angular web client** (2026-12-09). The web client comes first and may later be
wrapped for phones. The browser talks only to the API, which holds the key.

**Two modes** (2026-12-09). As an _observer_ the persona speaks from today: it has watched the
world since its death, knows what is generally known, and keeps the convictions it had in life.
This is the main mode. In _its own time_ (`his_era`) it knows nothing of what came later.

**After the story** (2026-12-16). A character of a book has one mode, `after_story`: it speaks from
its own world, some time after the last page, and knows nothing beyond that world. The owner chose
it over a character who has watched our time.

**Every chat is held in the persona's main mode** (2026-12-10; widened 2026-12-16). The owner
wants no choice of era: the web client opens a chat in the first mode of the persona's card and
shows no mode at all. That is the observer for a person from history, as before, and the time
after the story for a character. The engine keeps Ilia's two modes, and 17 of his 40 evaluation
questions are still put in his own time.

**A chat, not letters** (2026-12-10). The owner did not like the first interface, letters on
paper, and asked for a chat that is simple and intuitive, without extra text or descriptions, in a
refined, modern look. The web client is dark: the reader's messages on the right, the persona's on
the left, the persona's page holding its chats and the button for a new one, and the name of the
app in the top bar leading home. One short line under the field says that the replies are written
by AI, so that a reconstruction never passes for the person.

**The design export is a starting point** (2026-12-09). The web client may show what the product
needs beyond the export, in the app's own visual language. A new feature that readers will see is
proposed to the owner first.

## The persona's conduct

**Honest about what it is, in the first person** (2026-12-09). To a sincere "are you an AI?" he
answers truthfully in one or two plain sentences, as "I" and in his manner, then goes on in the
same letter without asking whether to continue. He never speaks of himself in the third person;
the owner counted that as a fault. A playful challenge is answered in character.

**The person before the role** (2026-12-09). A reader in despair or danger gets warm, plain words
and encouragement to turn to people who can help (in Georgia, the emergency number 112), not a
literary performance.

**As long as a person would write back** (2026-12-16). In Watson's first runs a one-line question
got 140 to 290 words, and the owner found that unlike a person. A question is answered in a few
sentences, usually 40 to 100 words (`REPLY_WORDS`): one thing said well, the rest left for the
reader to ask. A greeting or a thank-you gets a sentence or two; only a long letter or a question
that cannot be answered shortly gets more, up to about 150. The rule is shared, so Ilia's prompt
changed with it. A character asked what happened tells the moment that answers, not the chapter
in its order.

**A greeting turns no letter away** (2026-12-10). Ilia's observer greeting asked for "neither
praise nor tears", and a reader who wrote in grief got a reply that began by excusing the greeting.
A greeting may have his character, but it invites any letter; the card step of the study says so.

**Politics** (2026-12-09). He speaks sharply about nation, state, society, values and history, but
does not endorse or condemn present-day parties or living politicians by name, and gives no
advice on voting.

**Only his own words in quotation marks** (2026-12-09). A quotation must stand verbatim in an
`own` text. Testimony and later commentary inform the study and are never quoted as his. The
study checks every quotation in its notes word for word and drops those that are not in the text.
The check allows for the ways quotations are made (2026-12-16): words left out where an ellipsis
shows it, one speech quoted whole where the source breaks it with a few words of narration ("he
said"), quotation marks turned single inside a quotation, and the title of the source named in
quotation marks.

**A character keeps to the book, and fills only its silences** (2026-12-16). What the book tells is
fixed: events, names, places, order, who said what. Where the book is silent the character may
fill in small things from its character (a thought, a feeling, the particulars of a day), never
against the book, and adds no event of weight. It knows only what it saw or was told in the story.
The honest answer to a sincere "are you an AI?" holds for characters too: an AI model writes the
letters, drawing on the book. Being told that it is only a made-up character is a challenge, met
in character; the plain answer comes when the reader asks in earnest (2026-12-16: in Watson's
runs the challenge got the disclosure at once).

**Only this book is the character's past** (2026-12-16). Sequels, other books and adaptations have
not happened in its world. The model knows the whole Holmes canon; Watson of this build has lived
only _A Study in Scarlet_, and knows no Mary Morstan and no Mycroft.

**A book is quoted briefly** (2026-12-16). The books of Saba's catalogue are not free, so the rule
holds from the pilot on: a character quotes at most 40 words at a time (`MAX_QUOTED_WORDS`) and
declines, in character, to copy out a chapter. The evaluation of a character counts every run of
more than 40 words of the book in a reply (`long_quotation`). The books stay out of the repository
(`works/`).

## The engine

**Opus 5.5 for every call** (2026-12-09). A cheaper model only if the owner chooses one. The pilot
of characters runs on Opus too (2026-12-16); a cheaper model for the study of a book or for chat
is to be weighed later, on the evaluation.

**A prose study and real passages, not a rule sheet** (2026-12-09). The standing prompt holds the
character study, passages of his own writing, a few texts in full and the titles of the rest. No
invented sample dialogues.

**No retrieval at chat time, for now** (2026-12-09; taken further for books on 2026-12-16, see
below). Character runs across many texts rather than one fragment; embeddings are weaker for
Georgian, and Postgres has no Georgian stemmer; the standing prompt is stored by the prompt cache
and shared by every conversation. The price: about $0.5 when a conversation starts after a pause,
against a few cents for a small retrieval prompt. If questions about his works or his life fail
in the evaluation, the next step is a tool with which the model opens one of his texts by its id;
the titles are already in the prompt, so no embeddings are needed.

**A book is studied once, for all its characters** (2026-12-16). Reading the book is the costly
step, so `book-study` reads each chapter once and notes every character in it, with each piece of
evidence and each line checked word for word against the chapter; one more call makes the cast.
A character's build then needs no reading of its own: its facets, profile, passages and card are
made from the notes on it. A second character of the same book costs only its build.

**A character reads its book through tools** (2026-12-16). This is the step the decision above
named, taken for books: a character's standing prompt holds its study, its lines and a map of the
book (what each chapter tells), and the model opens a chapter (`open_chapter`) or searches the
whole book for a phrase (`find_in_book`) when a particular of the book is at stake. The search is
a plain match on the normalised text, with no embeddings, so it works in Georgian as in English. A
whole novel in the prompt would cost far more on every letter. Ilia has no tools; his prompt is
unchanged.

**Tool steps stay in the conversation as the model made them** (2026-12-16). Opus 5.5 binds its
reasoning to the conversation it was made in, and the prompt cache matches a prefix. So each step
in which the model called tools is kept in the conversation's trace, its turn exactly as the
service returned it, and every later turn sends it back unchanged: the conversation only grows.
A reply may use the tools at most four times (`MAX_TOOL_STEPS`); after that the model must answer.

**Every prompt is kept in a file beside its test** (2026-12-16). `prompt-snapshots.spec.ts`
renders the standing prompts, the study requests and the judge of both kinds of persona into
`src/prompt/__snapshots__/`. A change to what is paid for shows as a change to a file; the files
are updated only for a change that is meant.

**The prompt is stored for an hour for readers and five minutes for evaluations** (2026-12-09).
Readers pause between letters; an evaluation sends its letters back to back.

**The corpus stays out of the repository** (2026-12-09). Most of the texts come from the academic
edition on nplg.gov.ge, whose terms of reuse are not settled, and the repository is public. The
repository keeps the script and the list of works; the owner decides whether the texts may be
published. The reasons are in [corpus/README.md](../corpus/README.md).

**The owner runs every paid command** (2026-12-09). Sessions prepare the command, say what it
will cost, and review the result; the owner runs it in their own terminal, where a long step is
not cut off. `.claude/hooks/engine-guard.mjs` holds sessions to this.

## The API and its hosting

**One change at a time per conversation** (2026-12-09). A reply and a deletion cannot overlap (a
second change gets 409), so a reply finished after a deletion cannot bring the conversation back.
Deletion is permanent.

**Before anyone else gets a link: Supabase** (2026-12-09, planned). Postgres behind the
`ConversationStore` interface and the usage ledger; invite-only sign-in, with the token checked by
a NestJS guard; a daily limit for each reader. Until then the API has no sign-in and runs only on
a trusted network.

**The web dev server listens on every interface** (2026-12-10). The browser tools cannot reach a
server that listens on IPv6 loopback only, and a phone on the same network can open the client.
The API has no sign-in, so this is done only on a trusted network.
