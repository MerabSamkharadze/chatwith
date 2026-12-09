import { type DynamicModule, Global, Module } from '@nestjs/common';
import {
  ConversationEngine,
  type ModelGateway,
  PersonaLibrary,
  type Workspace,
} from '@marginalia/engine';

/** Injection token of the workspace the API serves. */
export const WORKSPACE = Symbol('Workspace');

/** What the persona engine runs on. */
export interface EngineOptions {
  workspace: Workspace;
  gateway: ModelGateway;
}

/** Makes the persona engine available to the rest of the API. */
@Global()
@Module({})
export class EngineModule {
  static forRoot({ workspace, gateway }: EngineOptions): DynamicModule {
    return {
      module: EngineModule,
      providers: [
        { provide: WORKSPACE, useValue: workspace },
        { provide: PersonaLibrary, useValue: new PersonaLibrary(workspace) },
        { provide: ConversationEngine, useValue: new ConversationEngine(gateway) },
      ],
      exports: [WORKSPACE, PersonaLibrary, ConversationEngine],
    };
  }
}
