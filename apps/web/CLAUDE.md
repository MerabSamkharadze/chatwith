# @marginalia/web

The Angular client of Kvali. Angular 21 without zone.js: standalone components, signals, `OnPush`, and the
built-in control flow (`@if`, `@for`, `@let`). Tests run on Vitest through `ng test`.

## Text and languages

- The interface speaks Georgian and English. Every string lives in
  `src/app/core/i18n/ui-text.ts`, in both languages, and reaches a component through `Locale`:
  `text` for the interface, `pick` for localised values from the API, `when` for times. No string
  is written into a template.
- Content in a language other than the page's carries its own `lang` attribute, so that screen
  readers and the styles of each language treat it right.

## Styles

- The design tokens and the rules every screen shares are in `src/styles.scss`. Components use the
  tokens, not raw colours, sizes or durations; a value the tokens lack is added there first.
- Hover styles sit inside `@media (hover: hover)`, so that a touch screen keeps no hover state.
- Motion uses the duration tokens, which `prefers-reduced-motion` sets to zero.
- A control's touch area is at least `--hit` (44px).
- The production build caps the styles of each component: 4 kB warns, 8 kB fails. A component near
  the cap is split, not given a larger cap.

## Scrolling in a conversation

`FollowEnd` and `KeepInView` (`src/app/shared/follow-end.ts`) keep the end of a conversation in
view while the reader is there. A question the reader has just sent is brought into view and held
near the top while its reply streams in; scrolling away lets go. The directive remembers the
positions it set itself (`placed`) to tell them from the reader's own scrolling. Keep that
distinction in any change to the scrolling.

## Checking a change

1. `pnpm --filter @marginalia/web test` and `pnpm --filter @marginalia/web run build`.
2. Look at the change in the browser at 390, 430 and 1440 pixels wide, in Georgian and in English.
   The dev server listens on `0.0.0.0:4200`. It does not pre-bundle `@marginalia/contract`
   (`prebundle` in `angular.json`), so a rebuilt contract reaches the browser without a stale
   cache.
3. A screen or feature that readers will see is proposed to the owner before it is built. The
   design it started from is a starting point, not a limit: build what the product needs in the
   app's own visual language.

### Replies without the model

A letter sent in the app that runs with the model costs money. Check the reply interface (waiting,
streaming, follow-up questions, failures, scrolling) without it:

- Run `pnpm demo` instead of `pnpm dev`, when the owner is not running `pnpm dev`: the replies are
  scripted and free.
- Or, in the app the owner is running:
  1. Write a test conversation, `{ "conversation": …, "traces": [] }`, with a fresh UUID into
     `data/conversations/`. It opens like a real one.
  2. Stub `window.fetch` through the browser tool's init script so that only
     `POST /api/conversations/:id/messages` is answered, with an NDJSON stream: `text` deltas, then
     `completed` (with `userMessage` and `personaMessage`) or `failed`.
  3. Before sending, check that `window.fetch` is the stub, then set the network to Offline: if the
     stub failed to load, the letter ends as `unavailable` instead of reaching the model.
  4. Afterwards, check that the conversation file still has its messages and that the last line of
     `data/usage.jsonl` is older than the check. Then delete the test file.
