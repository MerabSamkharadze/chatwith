import { readFileSync } from 'node:fs';

/*
 * Runs before every shell command a Claude Code session issues in this repository, and stops the
 * ones that spend the owner's money, change what readers talk to, or touch the Claude API key.
 * The owner's own `!` commands do not pass through hooks.
 *
 * - `study` and `book-study` (unless only `--estimate`) and `eval` call the model at a price. The
 *   owner runs them: the session is told to hand over the command with its expected cost.
 * - `activate` changes the build every reader talks to, and a letter posted to the API calls the
 *   model unless the API runs as `pnpm demo`: both are put to the owner first.
 * - The root `.env` holds the API key: a command that names it is put to the owner first. Loading
 *   it through a flag such as `--env-file-if-exists=.env` does not show it and passes.
 */

const input = JSON.parse(readFileSync(0, 'utf8'));
const command = input.tool_input?.command ?? '';

/** The command without heredoc bodies: text being written to a file is not being run. */
const withoutHeredocs = command
  .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|$)/g, ' ')
  .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, ' ');

/** The commands it runs, quoted text set aside, so that a message naming a command is no run of it. */
const steps = withoutHeredocs.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, 'Q').split(/&&|\|\||[;|\n]/);

const ENGINE_COMMAND = /(?:\bengine|[\\/]cli[\\/]main\.js)\s+(book-study|study|eval|activate)\b/;
/** The commands that may run with `--estimate` alone: they then only count tokens. */
const ESTIMATED = new Set(['study', 'book-study']);
const LETTER_TO_API = /\b(?:curl|wget|Invoke-RestMethod|Invoke-WebRequest)\b[^\n]*\/messages\b/i;
const ENV_FILE = /(?<![\w.=-])\.env(?![\w.-])/;

function engineDecision(step) {
  const match = step.match(ENGINE_COMMAND);
  if (!match) return null;
  const subcommand = match[1];
  if (subcommand === 'activate') {
    return {
      decision: 'ask',
      reason:
        'Activating a build changes the persona every reader talks to. Do it only after the owner has read the build and agreed.',
    };
  }
  if (ESTIMATED.has(subcommand) && /\s--estimate\b/.test(step)) return null;
  return {
    decision: 'deny',
    reason: `pnpm engine ${subcommand} calls the model and spends the owner's money. The owner runs paid commands: give them the exact command and its expected cost (packages/engine/CLAUDE.md), and they run it themselves.`,
  };
}

function decide() {
  const engine = steps.map(engineDecision).filter((found) => found !== null);
  const denied = engine.find((found) => found.decision === 'deny');
  if (denied) return denied;
  if (engine.length > 0) return engine[0];
  if (LETTER_TO_API.test(withoutHeredocs)) {
    return {
      decision: 'ask',
      reason:
        'Posting a letter to the API calls the model and costs money, unless the API runs as pnpm demo.',
    };
  }
  if (ENV_FILE.test(withoutHeredocs)) {
    return {
      decision: 'ask',
      reason:
        'The root .env holds the Claude API key. Its contents must never be printed, copied or sent.',
    };
  }
  return null;
}

const verdict = decide();
if (verdict) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: verdict.decision,
        permissionDecisionReason: verdict.reason,
      },
    }),
  );
}
