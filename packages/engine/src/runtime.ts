import { join } from 'node:path';
import { AnthropicGateway } from './model/anthropic-gateway.js';
import type { ModelGateway } from './model/model-gateway.js';
import { UsageLedger } from './model/usage-ledger.js';
import type { Workspace } from './workspace.js';

const USAGE_LEDGER_FILE = 'usage.jsonl';

/** The record of what the model calls of a workspace have cost. */
export function usageLedgerOf(workspace: Workspace): UsageLedger {
  return new UsageLedger(join(workspace.dataDir, USAGE_LEDGER_FILE));
}

/** The real language model; its calls are recorded in the workspace's usage ledger. */
export function anthropicGatewayOf(workspace: Workspace): ModelGateway {
  return new AnthropicGateway(usageLedgerOf(workspace));
}
