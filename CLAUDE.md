# Kvali: notes for Claude Code

Kvali is an app of written conversations with reconstructions of people from history, made by a
language model from what they left in writing. Its working name was Marginalia, which the
repository and the package scope `@marginalia/*` still carry. The one persona so far is Ilia
Chavchavadze (1837–1907). Read before changing anything:

- [README.md](README.md): what the project is, how it works, the layout and the commands.
- [docs/status.md](docs/status.md): what is built, what is being checked, what comes next.
- [docs/decisions.md](docs/decisions.md): choices already made, and why. Reopen one only with a
  new reason, and say what changed.
- The notes of each part: [apps/web](apps/web/CLAUDE.md), [apps/api](apps/api/CLAUDE.md),
  [packages/engine](packages/engine/CLAUDE.md).

## Rules that protect the owner

### Money

Every model call is paid from the owner's own API credit, and the credit is small.

- Never run `pnpm engine eval`, or `pnpm engine study` or `pnpm engine book-study` other than
  with `--estimate`. Give the owner the exact command and its expected cost, and they run it. The
  costs are in [packages/engine/CLAUDE.md](packages/engine/CLAUDE.md).
- Never send a letter to the API that runs with the model, from the browser or with `curl`. The
  reply interface is checked without the model; see apps/web/CLAUDE.md.
- Free to run: `pnpm engine corpus`, `work`, `work add`, `prompt`, `usage`, `study --estimate`,
  `book-study --estimate`, `pnpm test`, `pnpm demo`.
- After the owner runs a paid command, report what it cost (`pnpm engine usage`).
- Estimate with Georgian's rate: about 0.8 tokens per character on Opus 5.5, far more than
  English.

### The standing prompt

The chat prompt is about 60K tokens, stored by the prompt cache in two blocks: the voice, then the
mode. A change to anything in it (the build's `profile.md`, `exemplars.json`, the core texts, the
wording in `packages/engine/src/prompt/system-prompt.ts`) makes the next letter of every
conversation pay about $0.5 to store it again. Gather such changes into one, and measure it on
eval slices. What differs between conversations (the date, the page language, the greeting)
stays out of the standing prompt: it goes in the conversation context, after the first letter.

### Secrets and the public repository

- The Claude API key lives only in the root `.env`. Never read, print, copy or edit it, never ask
  for a key in chat, and never set `ANTHROPIC_API_KEY` as a system variable.
- The repository is public. Never commit `.env`, `data/`, the corpus texts, or a build's `notes/`
  and `facets/`, and leave their lines in `.gitignore` alone ([corpus/README.md](corpus/README.md)
  says why).

### The owner's data

- `data/conversations/` holds the owner's real conversations: never delete or change them. A test
  conversation gets a fresh UUID and is deleted when the check is done.
- `data/usage.jsonl` is the record of spending. Append-only; never edit it.
- `data/eval/` keeps every evaluation run; never delete one.

### The persona

- A build becomes the active one only after the owner has read its `profile.md` and agreed.
  `pnpm engine activate` and `personas/<id>/active-build.json` are theirs.
- Words given as his must stand verbatim in an `own` text of the corpus. Before calling a line of
  a build or a reply invented or misread, search `corpus/<id>/texts/` for every text it could rest
  on.
- A correction made by hand to a build is recorded in docs/status.md.
- The policies the owner approved are in docs/decisions.md: the first-person honest answer to a
  sincere "are you an AI?", the person before the role for a reader in trouble, and no stance on
  present-day parties or living politicians.
- Never change the question bank or the judge to raise the scores. A change to either is a change
  of its own, with its reason, and runs before it do not compare with runs after it.

### Git

The owner commits and pushes. Stop at `git status -sb` and propose a message: a `feat:` or `fix:`
subject in the imperative, then the line
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Guardrails in this folder

[.claude/settings.json](.claude/settings.json) denies reading or editing `.env` and runs
[.claude/hooks/engine-guard.mjs](.claude/hooks/engine-guard.mjs) before every shell command. The
guard refuses the paid engine commands, and puts to the owner `pnpm engine activate`, a letter
posted to the API, and any command that names `.env`. The rules above hold where the guard does
not reach, such as the browser.

## Working here

- Windows with Git Bash; Node 22 and pnpm 11. There is no Python: write scripts in Node.
- Change files with the edit tools, not with `node - <<'EOF'` scripts: template literals in them
  turn `\n` and other escapes into real characters.
- The web dev server listens on `0.0.0.0` (`apps/web/angular.json`), because the browser tools
  cannot reach a server that listens on IPv6 loopback only. Keep it so.
- The owner may already be running `pnpm dev` (ports 4200 and 3000). Look before starting another
  server, and stop the ones you start.
- The API, the web client and `pnpm engine` use `@marginalia/engine` and `@marginalia/contract`
  from their `dist/`. After changing either, run `pnpm run build:packages` (`pnpm dev` watches
  them).
- `Ilia Chavchavadze — Persona Chat MVP.html` in the root is the design export the first version
  of the web client was built from. It is 10 MB: search it, never read it whole.
- Temporary files go in the session's scratchpad, never in the repository.

## Before handing a change over

- `pnpm test`, `pnpm run lint` and `pnpm run format:check` pass.
- A web change also builds (`pnpm --filter @marginalia/web run build`, which enforces the style
  budgets) and has been looked at in the browser; see apps/web/CLAUDE.md.
- docs/status.md is updated when a milestone lands or a plan changes, and docs/decisions.md when
  a choice is made.

## Talking with the owner

The owner writes in Georgian: answer in Georgian, with technical terms in English. A persona's
style is მანერა or ხასიათი, never ხმა, which reads as an audio voice.
