import { join } from 'node:path';
import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ConversationsModule } from './conversations/conversations.module.js';
import { EngineModule, type EngineOptions } from './engine/engine.module.js';
import { PersonasModule } from './personas/personas.module.js';

/** Settings file at the root of the workspace; the model key lives there. */
const ENV_FILE = '.env';

@Module({})
export class AppModule {
  /** The API over the given workspace and language model. */
  static forRoot(engine: EngineOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: join(engine.workspace.root, ENV_FILE),
        }),
        EngineModule.forRoot(engine),
        PersonasModule,
        ConversationsModule,
      ],
    };
  }
}
