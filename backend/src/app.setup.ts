import { INestApplication } from '@nestjs/common';

/** Applies shared HTTP application configuration for bootstrap and integration tests. */
export async function configureApp(app: INestApplication): Promise<void> {
  app.setGlobalPrefix('api');

  if (process.env.ENABLE_SWAGGER === 'true') {
    const { DocumentBuilder, SwaggerModule } = await import('@nestjs/swagger');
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
}
