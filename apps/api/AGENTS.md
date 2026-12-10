# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

In this project, `src/main.ts` starts the API over the repository's workspace and the real model, listening on `PORT` (3000 by default; the root `.env` is read). `src/demo.ts` starts it over a sample voice with scripted replies (`pnpm run demo`), which costs nothing. `src/app.module.ts` is the root module: `AppModule.forRoot({ workspace, gateway })` wires the persona engine (`src/engine`), and the feature modules are `src/personas` and `src/conversations`.

Everything about personas, prompts and the model lives in `@marginalia/engine`; this app exposes it over HTTP, keeps conversations (`ConversationStore`) and streams replies. Shapes shared with clients come from `@marginalia/contract`.

Unit tests sit beside the code as `*.spec.ts` and e2e tests are in `test/`; Vitest runs both (`pnpm test`). The e2e tests run the API over the sample workspace and `ScriptedGateway` from `@marginalia/engine/sample`, never over the real model.

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

## What this API promises

Every route is under `/api`:

- `GET /personas` and `GET /personas/:personaId`.
- `POST /conversations` opens one, `GET /conversations?personaId=` lists a persona's conversations that hold a letter (latest first), `GET /conversations/:conversationId` reads one, and `DELETE /conversations/:conversationId` deletes it for good.
- `POST /conversations/:conversationId/messages` sends a letter. The reply is streamed as one JSON document per line, each a `ChatStreamEvent` from the contract: `text` deltas, then `completed` with both messages, or `failed` with a reason. The exchange is kept only once the reply is whole, and dropped if the reader leaves.

A conversation takes one change at a time, a reply or its deletion: a second one while the first is under way gets 409 (`#claim` in `conversations.service.ts`). That keeps a reply finished after a deletion from bringing the conversation back. Keep the rule when the storage changes.

Conversations are JSON files in `data/conversations/` (`FileConversationStore`), behind the `ConversationStore` interface. Postgres is planned behind the same interface (`docs/status.md`). Those files are the owner's real conversations: never delete or change them by hand.

There is no sign-in and no rate limit yet, so anyone who reaches the API spends the owner's credit. Do not expose it beyond a trusted network until the planned guard and daily limit exist.

A letter posted to the API started by `pnpm dev` calls the model and costs money; under `pnpm demo` the replies are scripted and free. Check changes to the routes with the e2e tests, which never reach the model.
