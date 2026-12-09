import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';

/** Path under which every route of the API lives. */
export const API_PREFIX = 'api';

/** Port the API listens on when `PORT` is not set. */
export const DEFAULT_PORT = 3000;

/** Applies what every way of starting the API has in common. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
