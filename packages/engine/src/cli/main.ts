#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { CONVERSATION_MODES, type ConversationMode } from '@marginalia/contract';
import { QUESTION_CATEGORIES, type Question } from '../eval/question.js';
import { ModelNotConfiguredError } from '../model/model-error.js';
import { isReady, PersonaLibrary, type ReadyPersonaSnapshot } from '../persona/persona-library.js';
import { anthropicGatewayOf, usageLedgerOf } from '../runtime.js';
import { resolveWorkspace } from '../workspace.js';
import { showCorpus } from './commands/corpus.js';
import { runEvaluation } from './commands/evaluate.js';
import { showPromptSize } from './commands/prompt.js';
import { runStudy } from './commands/study.js';
import { showUsage } from './commands/usage.js';

const HELP = `Usage: pnpm engine <command>

  corpus <persona>              what the corpus of a persona holds
  study <persona>               make a build: read the corpus, then write the facet reports, the character study, the passages and the card
      --estimate                only say how large the remaining reading is (costs nothing)
      --limit <n>               read at most n parts in this run
      --batch                   send the reading as a batch at half the price; collect it with a later run
      --build <id>              take up a build that was begun earlier
  activate <persona> <build>    make a finished build the one people talk to
  prompt <persona>              size of the standing prompt, and what it costs (costs nothing)
  eval <persona>                put the question bank to the persona
      --limit <n>               at most n questions
      --category <name>         only one category: ${QUESTION_CATEGORIES.join(', ')}
      --mode <name>             only one mode: ${CONVERSATION_MODES.join(', ')}
      --no-judge                automatic checks only
  usage                         what the model calls so far have cost

The commands study, prompt and eval call the model and need its key in .env at the root of the repository.`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    estimate: { type: 'boolean', default: false },
    batch: { type: 'boolean', default: false },
    'no-judge': { type: 'boolean', default: false },
    limit: { type: 'string' },
    build: { type: 'string' },
    category: { type: 'string' },
    mode: { type: 'string' },
  },
});

const workspace = resolveWorkspace();
const library = new PersonaLibrary(workspace);
const ledger = usageLedgerOf(workspace);
const gateway = anthropicGatewayOf(workspace);

async function main(): Promise<void> {
  const [command, personaId, buildId] = positionals;
  switch (command) {
    case 'corpus':
      return showCorpus(await library.get(required(personaId, 'persona')));
    case 'study':
      return runStudy(gateway, workspace, await library.get(required(personaId, 'persona')), {
        buildId: values.build,
        batch: values.batch,
        limit: limit(),
        estimate: values.estimate,
      });
    case 'activate':
      await library.activate(required(personaId, 'persona'), required(buildId, 'build'));
      console.log(`${personaId} now speaks from build ${buildId}.`);
      return;
    case 'prompt':
      return showPromptSize(gateway, await readyPersona(required(personaId, 'persona')));
    case 'eval':
      return runEvaluation(
        gateway,
        ledger,
        workspace,
        await readyPersona(required(personaId, 'persona')),
        {
          category: oneOf<Question['category']>(values.category, QUESTION_CATEGORIES, 'category'),
          mode: oneOf<ConversationMode>(values.mode, CONVERSATION_MODES, 'mode'),
          limit: limit(),
          assess: !values['no-judge'],
        },
      );
    case 'usage':
      return showUsage(ledger);
    default:
      console.log(HELP);
  }
}

async function readyPersona(personaId: string): Promise<ReadyPersonaSnapshot> {
  const persona = await library.get(personaId);
  if (!isReady(persona)) {
    throw new Error(`${personaId} has no active build yet: run study, then activate`);
  }
  return persona;
}

function required(value: string | undefined, name: string): string {
  if (value === undefined) throw new Error(`Missing <${name}>.\n\n${HELP}`);
  return value;
}

function limit(): number | undefined {
  if (values.limit === undefined) return undefined;
  const parsed = Number.parseInt(values.limit, 10);
  if (!Number.isInteger(parsed) || parsed < 1)
    throw new Error('--limit takes a whole number above 0');
  return parsed;
}

function oneOf<Value extends string>(
  value: string | undefined,
  allowed: readonly Value[],
  name: string,
): Value | undefined {
  if (value === undefined) return undefined;
  const found = allowed.find((candidate) => candidate === value);
  if (found === undefined) throw new Error(`--${name} is one of: ${allowed.join(', ')}`);
  return found;
}

try {
  await main();
} catch (error) {
  process.exitCode = 1;
  if (error instanceof ModelNotConfiguredError) {
    console.error(
      'The model cannot be reached: put ANTHROPIC_API_KEY into .env at the root of the repository (see .env.example).',
    );
  } else {
    console.error(error instanceof Error ? error.message : error);
  }
}
