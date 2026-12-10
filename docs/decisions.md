# Decisions

Choices already made, with the reason for each. Reopen one only with a new reason, and record the
new decision here with its date. Where the project stands is in [status.md](status.md).

## The product

**The app is called Kvali** (2026-12-10). The owner named it. Its working name was Marginalia,
which the repository and the package scope `@marginalia/*` keep for now; renaming them is a
change of its own.

**One persona first, measured before growing** (2026-12-09). Ilia Chavchavadze alone, until the
evaluation shows how faithfully a character can be rebuilt from a corpus. The persona builder
stays general, so that later voices, including ones readers build from their own sources, use the
same engine.

**Text only** (2026-12-09). Letters, no audio voice; the composer has no microphone.

**NestJS API, Angular web client** (2026-12-09). The web client comes first and may later be
wrapped for phones. The browser talks only to the API, which holds the key.

**Two modes** (2026-12-09). As an _observer_ the persona speaks from today: it has watched the
world since its death, knows what is generally known, and keeps the convictions it had in life.
This is the main mode. In _its own time_ (`his_era`) it knows nothing of what came later.

**Every chat is held today** (2026-12-10). The owner wants no choice of era: the web client
opens every chat in the observer mode and shows no mode at all. The engine keeps both modes, and
17 of the 40 evaluation questions are still put in his own time.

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

**A greeting turns no letter away** (2026-12-10). Ilia's observer greeting asked for "neither
praise nor tears", and a reader who wrote in grief got a reply that began by excusing the greeting.
A greeting may have his character, but it invites any letter; the card step of the study says so.

**Politics** (2026-12-09). He speaks sharply about nation, state, society, values and history, but
does not endorse or condemn present-day parties or living politicians by name, and gives no
advice on voting.

**Only his own words in quotation marks** (2026-12-09). A quotation must stand verbatim in an
`own` text. Testimony and later commentary inform the study and are never quoted as his. The
study checks every quotation in its notes word for word and drops those that are not in the text.

## The engine

**Opus 5.5 for every call** (2026-12-09). A cheaper model only if the owner chooses one.

**A prose study and real passages, not a rule sheet** (2026-12-09). The standing prompt holds the
character study, passages of his own writing, a few texts in full and the titles of the rest. No
invented sample dialogues.

**No retrieval at chat time, for now** (2026-12-09). Character runs across many texts rather than
one fragment; embeddings are weaker for Georgian, and Postgres has no Georgian stemmer; the
standing prompt is stored by the prompt cache and shared by every conversation. The price: about
$0.5 when a conversation starts after a pause, against a few cents for a small retrieval prompt.
If questions about his works or his life fail in the evaluation, the next step is a tool with which
the model opens one of his texts by its id; the titles are already in the prompt, so no
embeddings are needed.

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
