import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Applies shared HTTP application configuration for bootstrap and integration tests. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  const config = new DocumentBuilder()
    .setTitle('Shopify Telemetry API')
    .setDescription(
      'Dev store synchronization, health, and telemetry endpoints',
    )
    .setVersion('1.0')
    .addApiKey(
      { type: 'apiKey', in: 'header', name: 'X-Sync-Secret' },
      'sync-secret',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
}
