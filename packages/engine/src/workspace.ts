import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** File that marks the root of the repository. */
const WORKSPACE_MARKER = 'pnpm-workspace.yaml';

/** Where the project keeps its source material, personas and runtime data. */
export interface Workspace {
  root: string;
  /** Source material, one folder per persona. */
  corpusDir: string;
  /** Persona definitions and their builds. */
  personasDir: string;
  /** Question banks for evaluation. */
  evalDir: string;
  /** Runtime output: conversations, usage ledger, evaluation runs. Not committed. */
  dataDir: string;
}

/** The workspace whose folders sit directly in `root`. */
export function workspaceAt(root: string): Workspace {
  return {
    root,
    corpusDir: join(root, 'corpus'),
    personasDir: join(root, 'personas'),
    evalDir: join(root, 'eval'),
    dataDir: join(root, 'data'),
  };
}

/** The workspace of the repository that `startDir` lies in. */
export function resolveWorkspace(startDir: string = process.cwd()): Workspace {
  return workspaceAt(findWorkspaceRoot(startDir));
}

/** Walks up from `startDir` to the folder that holds the workspace marker. */
function findWorkspaceRoot(startDir: string): string {
  let current = startDir;
  for (;;) {
    if (existsSync(join(current, WORKSPACE_MARKER))) return current;
    const parent = dirname(current);
    if (parent === current) {
      throw new Error(`No ${WORKSPACE_MARKER} found above ${startDir}`);
    }
    current = parent;
  }
}
