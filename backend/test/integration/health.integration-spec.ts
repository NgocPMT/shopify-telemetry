import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

describe('HealthController (integration)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await configureApp(app);
    await app.init();
  });

  it('/api/health (GET) returns 200 with ok status', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('/api (GET) returns 404 after removing getHello', () => {
    return request(app.getHttpServer()).get('/api').expect(404);
  });

  it('/api/health (POST) returns 404', () => {
    return request(app.getHttpServer()).post('/api/health').expect(404);
  });

  it('/api/ready (GET) returns 200 when database is reachable', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/ready')
      .expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.details.database.status).toBe('up');
  });

  it('/api/docs-json (GET) returns 404 when ENABLE_SWAGGER is not true', () => {
    return request(app.getHttpServer()).get('/api/docs-json').expect(404);
  });

  it('/api/docs-json (GET) returns OpenAPI specification when ENABLE_SWAGGER=true', async () => {
    const previous = process.env.ENABLE_SWAGGER;
    process.env.ENABLE_SWAGGER = 'true';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const swaggerApp = moduleFixture.createNestApplication();
    await configureApp(swaggerApp);
    await swaggerApp.init();

    try {
      const response = await request(swaggerApp.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      expect(response.body.openapi).toBeDefined();
      expect(response.body.paths).toHaveProperty('/api/health');
      expect(response.body.paths).toHaveProperty('/api/ready');
      expect(response.body.paths).toHaveProperty('/api/sync');
      expect(response.body.components?.securitySchemes).toHaveProperty(
        'sync-secret',
      );
    } finally {
      await swaggerApp.close();
      if (previous === undefined) {
        delete process.env.ENABLE_SWAGGER;
      } else {
        process.env.ENABLE_SWAGGER = previous;
      }
    }
  });

  afterEach(async () => {
    await app.close();
  });
});
