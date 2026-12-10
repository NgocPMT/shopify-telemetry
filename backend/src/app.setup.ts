import { INestApplication } from '@nestjs/common';

/** Applies shared HTTP application configuration for bootstrap and integration tests. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
}
